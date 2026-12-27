package net.balmir.ebankbot.agents;

import org.springframework.ai.chat.model.ToolContext;
import org.springframework.ai.tool.ToolCallback;
import org.springframework.ai.tool.ToolCallbackProvider;
import org.springframework.ai.tool.definition.ToolDefinition;

import java.util.Arrays;

/**
 * Rejoue une fois un appel d'outil MCP qui echoue. Quand un service MCP redemarre, la session que le bot
 * tenait devient perimee: le premier appel echoue puis le client MCP se reconnecte, et le second reussit.
 * Sans ce rejeu, le modele recevait l'erreur et repondait qu'il n'avait trouve aucune information.
 */
public class RetryingToolCallbackProvider implements ToolCallbackProvider {

    private final ToolCallbackProvider delegate;

    public RetryingToolCallbackProvider(ToolCallbackProvider delegate) {
        this.delegate = delegate;
    }

    @Override
    public ToolCallback[] getToolCallbacks() {
        ToolCallback[] callbacks;
        try {
            callbacks = delegate.getToolCallbacks();
        } catch (RuntimeException firstFailure) {
            callbacks = delegate.getToolCallbacks();
        }
        return Arrays.stream(callbacks).map(Retrying::new).toArray(ToolCallback[]::new);
    }

    private record Retrying(ToolCallback delegate) implements ToolCallback {

        @Override
        public ToolDefinition getToolDefinition() {
            return delegate.getToolDefinition();
        }

        @Override
        public String call(String toolInput) {
            try {
                return delegate.call(toolInput);
            } catch (RuntimeException firstFailure) {
                return delegate.call(toolInput);
            }
        }

        @Override
        public String call(String toolInput, ToolContext toolContext) {
            try {
                return delegate.call(toolInput, toolContext);
            } catch (RuntimeException firstFailure) {
                return delegate.call(toolInput, toolContext);
            }
        }
    }
}
