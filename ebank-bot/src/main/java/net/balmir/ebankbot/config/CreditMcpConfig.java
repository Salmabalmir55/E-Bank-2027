package net.balmir.ebankbot.config;

import io.modelcontextprotocol.client.transport.customizer.McpSyncHttpClientRequestCustomizer;
import org.springframework.ai.mcp.McpToolFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.net.URI;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

@Configuration
public class CreditMcpConfig {

    /** Outils de credit: appeles par le code du bot avec le chatId Telegram, jamais par le modele de langage. */
    static final Set<String> CREDIT_TOOLS = Set.of(
            "linkTelegramAccount", "prepareCreditRequest", "confirmCreditRequest", "cancelCreditRequest",
            "myCreditRequests");

    /**
     * Retire les outils de credit de ceux proposes au modele: sinon une conversation pourrait lui faire
     * appeler un outil avec le chatId d'un autre client. Le depot passe uniquement par le dialogue du bot.
     */
    @Bean
    McpToolFilter creditToolsHiddenFromModel() {
        return (connection, tool) -> !CREDIT_TOOLS.contains(tool.name());
    }

    /**
     * Ajoute la cle de service aux appels vers les serveurs MCP de l'application (clients, comptes,
     * credit), qui sont tous proteges. Aucun autre serveur ne la recoit.
     */
    @Bean
    McpSyncHttpClientRequestCustomizer serviceKeyForOwnMcpServers(
            @Value("${spring.ai.mcp.client.streamable-http.connections.customer.url}") String customerUrl,
            @Value("${spring.ai.mcp.client.streamable-http.connections.ebank.url}") String ebankUrl,
            @Value("${spring.ai.mcp.client.streamable-http.connections.credit.url}") String creditUrl,
            @Value("${ebank.credit.service-key:}") String serviceKey) {
        List<URI> own = Stream.of(customerUrl, ebankUrl, creditUrl).map(URI::create).toList();
        return (builder, method, endpoint, body, context) -> {
            boolean ownServer = own.stream().anyMatch(u -> endpoint.getHost().equals(u.getHost()) && endpoint.getPort() == u.getPort());
            if (ownServer && !serviceKey.isBlank()) {
                builder.header("X-Service-Key", serviceKey);
            }
        };
    }
}
