package net.balmir.ebankbot.discord;

import com.zgamelogic.discord.annotations.DiscordController;
import com.zgamelogic.discord.annotations.DiscordMapping;
import jakarta.annotation.PostConstruct;
import net.balmir.ebankbot.agents.EbankAIAgent;
import net.dv8tion.jda.api.JDABuilder;
import net.dv8tion.jda.api.events.message.MessageReceivedEvent;
import net.dv8tion.jda.api.hooks.ListenerAdapter;
import net.dv8tion.jda.api.requests.GatewayIntent;
import net.balmir.ebankbot.security.ChatAccessPolicy;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;


@Component
@DiscordController
@ConditionalOnProperty(name = "discord.enabled", havingValue = "true")
public class DiscordBot {
    private EbankAIAgent ebankAIAgent;
    private final ChatAccessPolicy access;

    public DiscordBot(EbankAIAgent ebankAIAgent, ChatAccessPolicy access) {
        this.access = access;
        this.ebankAIAgent = ebankAIAgent;
    }
    @DiscordMapping
    public void perform(MessageReceivedEvent event){
        if (event.getAuthor().isBot()) return;
        String userId = event.getAuthor().getId();
        if (!access.discordAllowed(userId)) {
            event.getChannel().sendMessage(access.discordDenied(userId)).queue();
            return;
        }
        String query = event.getMessage().getContentRaw();
        String response = ebankAIAgent.chat(new Prompt(query));
        event.getChannel().sendMessage(response).queue();
    }
}