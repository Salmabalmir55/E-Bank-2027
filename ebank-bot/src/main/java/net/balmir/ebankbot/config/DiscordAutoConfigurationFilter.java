package net.balmir.ebankbot.config;

import java.util.Arrays;

import org.springframework.boot.autoconfigure.AutoConfigurationImportFilter;
import org.springframework.boot.autoconfigure.AutoConfigurationMetadata;
import org.springframework.context.EnvironmentAware;
import org.springframework.core.env.Environment;

public class DiscordAutoConfigurationFilter implements AutoConfigurationImportFilter, EnvironmentAware {
    private Environment environment;

    @Override
    public void setEnvironment(Environment environment) {
        this.environment = environment;
    }

    @Override
    public boolean[] match(String[] autoConfigurationClasses, AutoConfigurationMetadata autoConfigurationMetadata) {
        boolean[] matches = new boolean[autoConfigurationClasses.length];
        Arrays.fill(matches, true);

        if (!environment.getProperty("discord.enabled", Boolean.class, false) || !discordReachable()) {
            for (int i = 0; i < autoConfigurationClasses.length; i++) {
                if (autoConfigurationClasses[i] != null
                        && autoConfigurationClasses[i].startsWith("com.zgamelogic.discord.")) {
                    matches[i] = false;
                }
            }
        }

        return matches;
    }

    /**
     * Le client Discord se connecte dans le constructeur de son bean: une coupure reseau (delai depasse)
     * ferait echouer tout le demarrage. Si Discord ne repond pas vite, le bot demarre sans Discord.
     */
    private boolean discordReachable() {
        try {
            var client = java.net.http.HttpClient.newBuilder().connectTimeout(java.time.Duration.ofSeconds(8)).build();
            var request = java.net.http.HttpRequest.newBuilder(java.net.URI.create("https://discord.com/api/v10/gateway"))
                    .timeout(java.time.Duration.ofSeconds(8)).GET().build();
            client.send(request, java.net.http.HttpResponse.BodyHandlers.discarding());
            return true;
        } catch (Exception e) {
            System.err.println("[ebank-bot] Discord injoignable (" + e + "): le bot demarre sans Discord, relancez-le quand le reseau fonctionne.");
            return false;
        }
    }
}
