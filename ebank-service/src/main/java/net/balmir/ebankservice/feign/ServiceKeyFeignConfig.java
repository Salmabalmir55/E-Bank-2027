package net.balmir.ebankservice.feign;

import feign.RequestInterceptor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Presente la cle de service a customer-service, dont l'API est protegee. */
@Configuration
class ServiceKeyFeignConfig {

    @Bean
    RequestInterceptor serviceKeyInterceptor(@Value("${ebank.bot.service-key:}") String key) {
        return template -> {
            if (!key.isBlank()) {
                template.header("X-Service-Key", key);
            }
        };
    }
}
