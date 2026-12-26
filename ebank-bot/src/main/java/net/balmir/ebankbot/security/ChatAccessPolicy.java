package net.balmir.ebankbot.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Le chat libre (agent IA) donne acces aux donnees de tous les clients par les outils MCP. Sur
 * Telegram et Discord il est donc reserve a une liste blanche d'identifiants. Liste vide = personne.
 * Le dialogue de credit de Telegram n'est pas concerne: il ne manipule que le compte lie.
 */
@Component
public class ChatAccessPolicy {

    private final Set<String> telegramChats;
    private final Set<String> discordUsers;

    public ChatAccessPolicy(@Value("${ebank.chat.telegram.allowed-chat-ids:}") String telegramChats,
                            @Value("${ebank.chat.discord.allowed-user-ids:}") String discordUsers) {
        this.telegramChats = parse(telegramChats);
        this.discordUsers = parse(discordUsers);
    }

    static Set<String> parse(String csv) {
        return Arrays.stream(csv.split(",")).map(String::trim).filter(s -> !s.isEmpty()).collect(Collectors.toUnmodifiableSet());
    }

    public boolean telegramAllowed(long chatId) {
        return telegramChats.contains(String.valueOf(chatId));
    }

    public boolean discordAllowed(String userId) {
        return discordUsers.contains(userId);
    }

    public String telegramDenied(long chatId) {
        return "L'assistant est reserve aux conseillers autorises. Pour deposer ou suivre une demande de credit, "
                + "utilisez /lier, /credit ou /mes_demandes. (Identifiant de ce chat: " + chatId + ")";
    }

    public String discordDenied(String userId) {
        return "L'assistant est reserve aux conseillers autorises. (Identifiant Discord: " + userId + ")";
    }
}
