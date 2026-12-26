package net.balmir.creditservice.events;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/**
 * Evenement a publier, enregistre dans la MEME transaction que la demande de credit
 * (patron outbox). Un relais le publie ensuite sur Kafka et le marque comme envoye.
 */
@Entity
@Table(name = "outbox_event", indexes = @Index(name = "idx_outbox_unsent", columnList = "sentAt,id"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class OutboxEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String topic;

    /** Cle Kafka = reference de la demande. */
    @Column(name = "event_key", nullable = false, length = 64)
    private String eventKey;

    @Column(nullable = false, length = 4000)
    private String payload;

    @Column(nullable = false)
    private Instant createdAt;

    /** Renseigne une fois l'evenement accepte par Kafka. */
    private Instant sentAt;

    @Column(nullable = false)
    private int attempts;
}
