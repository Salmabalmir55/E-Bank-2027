package net.balmir.ebankbot.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ChatAccessPolicyTest {

    @Test
    void parDefautPersonneNAAccesAuChatLibre() {
        ChatAccessPolicy p = new ChatAccessPolicy("", "");
        assertFalse(p.telegramAllowed(42L));
        assertFalse(p.discordAllowed("42"));
    }

    @Test
    void seuleLaListeBlancheEstAutorisee() {
        ChatAccessPolicy p = new ChatAccessPolicy(" 111, 222 ", "abc,def");
        assertTrue(p.telegramAllowed(111L));
        assertTrue(p.telegramAllowed(222L));
        assertFalse(p.telegramAllowed(333L));
        assertTrue(p.discordAllowed("def"));
        assertFalse(p.discordAllowed("xyz"));
    }

    @Test
    void leRefusIndiqueLIdentifiantEtLesCommandesDeCredit() {
        ChatAccessPolicy p = new ChatAccessPolicy("", "");
        assertTrue(p.telegramDenied(7L).contains("7"));
        assertTrue(p.telegramDenied(7L).contains("/credit"));
        assertTrue(p.discordDenied("9").contains("9"));
    }
}
