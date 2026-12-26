package net.balmir.creditservice.events;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;

/**
 * Patron outbox, premiere moitie: l'evenement est ecrit dans la table outbox_event
 * dans la meme transaction que la demande (juste avant le commit). Les deux sont donc
 * enregistres ensemble ou pas du tout. La publication sur Kafka est faite par OutboxRelay.
 */
@Component
@ConditionalOnProperty(name = "ebank.events.enabled", havingValue = "true", matchIfMissing = true)
class CreditEventPublisher {

    private final OutboxEventRepository outbox;
    private final JsonMapper json;
    private final String createdTopic;
    private final String decidedTopic;

    CreditEventPublisher(OutboxEventRepository outbox, JsonMapper json,
                         @Value("${ebank.events.topic.created:credit.request.created}") String createdTopic,
                         @Value("${ebank.events.topic.decided:credit.request.decided}") String decidedTopic) {
        this.outbox = outbox;
        this.json = json;
        this.createdTopic = createdTopic;
        this.decidedTopic = decidedTopic;
    }

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
    void on(CreditEvent event) {
        String topic = event.type() == CreditEvent.EventType.CREDIT_REQUEST_CREATED ? createdTopic : decidedTopic;
        outbox.save(OutboxEvent.builder()
                .topic(topic)
                .eventKey(event.reference())
                .payload(json.writeValueAsString(event))
                .createdAt(Instant.now())
                .build());
    }
}
