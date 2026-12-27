package net.balmir.ebankbot.agents;

import org.junit.jupiter.api.Test;
import org.springframework.ai.tool.ToolCallback;
import org.springframework.ai.tool.definition.ToolDefinition;

import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class RetryingToolCallbackProviderTest {

    /** Outil qui echoue les {@code failures} premieres fois, comme une session MCP perimee. */
    private static ToolCallback flaky(int failures, AtomicInteger calls) {
        return new ToolCallback() {
            @Override
            public ToolDefinition getToolDefinition() {
                return ToolDefinition.builder().name("getAllCustomers").description("test").inputSchema("{}").build();
            }

            @Override
            public String call(String toolInput) {
                if (calls.incrementAndGet() <= failures) throw new IllegalStateException("session perimee");
                return "ok";
            }
        };
    }

    private static ToolCallback wrap(ToolCallback callback) {
        return new RetryingToolCallbackProvider(() -> new ToolCallback[]{callback}).getToolCallbacks()[0];
    }

    @Test
    void unEchecIsoleEstRejoueEtReussit() {
        AtomicInteger calls = new AtomicInteger();
        assertEquals("ok", wrap(flaky(1, calls)).call("{}"));
        assertEquals(2, calls.get());
    }

    @Test
    void unEchecPersistantEstRemonteApresUnSeulRejeu() {
        AtomicInteger calls = new AtomicInteger();
        assertThrows(IllegalStateException.class, () -> wrap(flaky(5, calls)).call("{}"));
        assertEquals(2, calls.get());
    }

    @Test
    void unAppelQuiReussitNEstPasRejoue() {
        AtomicInteger calls = new AtomicInteger();
        assertEquals("ok", wrap(flaky(0, calls)).call("{}"));
        assertEquals(1, calls.get());
    }
}
