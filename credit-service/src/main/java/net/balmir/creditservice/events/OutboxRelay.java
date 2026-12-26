package net.balmir.creditservice.events;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Patron outbox, seconde moitie: publie sur Kafka les evenements pas encore envoyes, dans
 * l'ordre d'enregistrement. Si Kafka est indisponible, l'evenement reste dans la table et sera
 * retente au passage suivant (livraison au moins une fois: les consommateurs sont idempotents).
 * On s'arrete au premier echec pour ne pas inverser l'ordre des evenements.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "ebank.events.enabled", havingValue = "true", matchIfMissing = true)
public class OutboxRelay {

    private final OutboxEventRepository outbox;
    private final KafkaTemplate<String, String> kafka;

    OutboxRelay(OutboxEventRepository outbox, KafkaTemplate<String, String> kafka) {
        this.outbox = outbox;
        this.kafka = kafka;
    }

    @Scheduled(fixedDelayString = "${ebank.events.relay-delay-ms:1000}")
    public synchronized void flush() {
        List<OutboxEvent> pending = outbox.findTop100BySentAtIsNullOrderByIdAsc();
        for (OutboxEvent e : pending) {
            try {
                kafka.send(e.getTopic(), e.getEventKey(), e.getPayload()).get(5, TimeUnit.SECONDS);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return;
            } catch (Exception ex) {
                e.setAttempts(e.getAttempts() + 1);
                outbox.save(e);
                log.warn("Kafka indisponible, evenement {} ({}) conserve pour une nouvelle tentative: {}",
                        e.getId(), e.getEventKey(), ex.toString());
                return;
            }
            e.setSentAt(Instant.now());
            e.setAttempts(e.getAttempts() + 1);
            outbox.save(e);
            log.info("Evenement publie sur {} (cle={})", e.getTopic(), e.getEventKey());
        }
    }

    public long pending() {
        return outbox.countBySentAtIsNull();
    }
}
