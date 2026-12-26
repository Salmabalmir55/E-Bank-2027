package net.balmir.ebankbot.telegram;


import jakarta.annotation.PostConstruct;
import net.balmir.ebankbot.agents.EbankAIAgent;
import net.balmir.ebankbot.credit.CreditDialog;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.content.Media;
import org.springframework.beans.factory.annotation.Value;
import net.balmir.ebankbot.security.ChatAccessPolicy;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Component;
import org.springframework.util.MimeTypeUtils;
import org.telegram.telegrambots.bots.TelegramLongPollingBot;
import org.telegram.telegrambots.meta.TelegramBotsApi;
import org.telegram.telegrambots.meta.api.methods.ActionType;
import org.telegram.telegrambots.meta.api.methods.GetFile;
import org.telegram.telegrambots.meta.api.methods.send.SendChatAction;
import org.telegram.telegrambots.meta.api.methods.send.SendMessage;
import org.telegram.telegrambots.meta.api.objects.File;
import org.telegram.telegrambots.meta.api.objects.PhotoSize;
import org.telegram.telegrambots.meta.api.objects.Update;
import org.telegram.telegrambots.meta.exceptions.TelegramApiException;
import org.telegram.telegrambots.updatesreceivers.DefaultBotSession;

import java.net.URL;
import java.util.ArrayList;
import java.util.List;

@Component
@ConditionalOnProperty(name = "telegram.enabled", havingValue = "true")
@lombok.extern.slf4j.Slf4j
public class TelegramBot extends TelegramLongPollingBot {
    @Value("${telegram.token}")
    private String telegramBotToken;
    @Value("${telegram.username:Ebank50bot}")
    private String botUsername;
    private EbankAIAgent aiAgent;
    private final CreditDialog creditDialog;
    private final ChatAccessPolicy access;

    public TelegramBot(EbankAIAgent aiAgent, CreditDialog creditDialog, ChatAccessPolicy access) {
        this.access = access;
        this.aiAgent = aiAgent;
        this.creditDialog = creditDialog;
    }
    /**
     * Enregistre le bot aupres de Telegram. Une coupure reseau ne doit pas empecher le reste de
     * l'application (chat web, Discord) de demarrer: on reessaie toutes les 30 secondes en arriere-plan.
     */
    @PostConstruct
    public void registerTelegramBot(){
        if (!tryRegister()) {
            var retry = java.util.concurrent.Executors.newSingleThreadScheduledExecutor(r -> {
                Thread t = new Thread(r, "telegram-register-retry");
                t.setDaemon(true);
                return t;
            });
            retry.scheduleWithFixedDelay(() -> {
                if (tryRegister()) {
                    retry.shutdown();
                }
            }, 30, 30, java.util.concurrent.TimeUnit.SECONDS);
        }
    }

    private boolean tryRegister() {
        try {
            TelegramBotsApi api = new TelegramBotsApi(DefaultBotSession.class);
            api.registerBot(this);
            log.info("Bot Telegram enregistre");
            return true;
        } catch (Exception e) {
            log.warn("Telegram injoignable ({}), nouvelle tentative dans 30 s", e.toString());
            return false;
        }
    }

    @Override
    public void onUpdateReceived(Update telegraRequest) {
        try {
            if(!telegraRequest.hasMessage()) return;
            String messageText = telegraRequest.getMessage().getText();
            Long chatId = telegraRequest.getMessage().getChatId();
            List<PhotoSize> photos = telegraRequest.getMessage().getPhoto();
            List<Media> mediaList = new ArrayList<>();
            String caption =null;
            if (photos!=null){
                caption = telegraRequest.getMessage().getCaption();
                if (caption==null) caption="What do see in this image";

                for (PhotoSize ps : photos){
                    String fileId = ps.getFileId();
                    GetFile getFile = new GetFile();
                    getFile.setFileId(fileId);
                    File file = execute(getFile);
                    String filePath = file.getFilePath();
                    String textUrl = "https://api.telegram.org/file/bot"
                            +getBotToken()+"/"+filePath;
                    URL fileUrl = new URL(textUrl);
                    mediaList.add(Media.builder()
                            .id(fileId)
                            .mimeType(MimeTypeUtils.IMAGE_PNG)
                            .data(new UrlResource(fileUrl))
                            .build());
                }
            }
            // Depot de credit et liaison de compte: dialogue deterministe, hors modele de langage.
            if (messageText != null && mediaList.isEmpty()) {
                var creditReply = creditDialog.handle(chatId, messageText);
                if (creditReply.isPresent()) {
                    sendTextMessage(chatId, creditReply.get());
                    return;
                }
            }
            if (!access.telegramAllowed(chatId)) {
                sendTextMessage(chatId, access.telegramDenied(chatId));
                return;
            }
            String query = messageText!=null?messageText:caption;
            UserMessage userMessage = UserMessage.builder()
                    .text(query)
                    .media(mediaList)
                    .build();
            sendTypingQuestion(chatId);
            String answer = aiAgent.chat(new Prompt(userMessage));
            sendTextMessage(chatId, answer);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    @Override
    public String getBotUsername() {
        return botUsername;
    }

    @Override
    public String getBotToken() {
        return telegramBotToken;
    }

    private void sendTextMessage(long chatId, String text) throws TelegramApiException {
        SendMessage sendMessage = new SendMessage(String.valueOf(chatId), text);
        execute(sendMessage);
    }
    private void sendTypingQuestion(long chatId) throws TelegramApiException {
        SendChatAction sendChatAction = new SendChatAction();
        sendChatAction.setChatId(String.valueOf(chatId));
        sendChatAction.setAction(ActionType.TYPING);
        execute(sendChatAction);
    }
}