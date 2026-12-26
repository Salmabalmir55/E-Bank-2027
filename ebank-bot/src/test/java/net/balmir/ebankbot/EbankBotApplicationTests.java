package net.balmir.ebankbot;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
        "spring.ai.mcp.client.initialized=false",
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "telegram.enabled=false",
        "discord.enabled=false",
        "spring.ai.openai.api-key=test",
        "spring.security.oauth2.resourceserver.jwt.issuer-uri=http://localhost:0/unused"})
class EbankBotApplicationTests {

    @Test
    void contextLoads() {
    }

}
