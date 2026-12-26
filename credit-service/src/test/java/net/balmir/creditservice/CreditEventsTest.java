package net.balmir.creditservice;

import net.balmir.creditservice.entities.Channel;
import net.balmir.creditservice.entities.CreditRequest;
import net.balmir.creditservice.entities.CreditStatus;
import net.balmir.creditservice.events.OutboxRelay;
import net.balmir.creditservice.repository.CreditRequestRepository;
import net.balmir.creditservice.service.CreditRequestService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@SpringBootTest
@TestPropertySource(properties = "ebank.events.enabled=true")
class CreditEventsTest {

    @Autowired CreditRequestService service;
    @Autowired CreditRequestRepository repository;
    @Autowired OutboxRelay relay;
    @MockitoBean KafkaTemplate<String, String> kafka;

    @Test
    void laCreationPublieUnEvenementCleParLaReferenceApresLEnregistrement() {
        AtomicBoolean presentEnBase = new AtomicBoolean();
        when(kafka.send(anyString(), anyString(), anyString())).thenAnswer(inv -> {
            presentEnBase.set(repository.findByReference(inv.getArgument(1)).isPresent());
            return CompletableFuture.completedFuture(null);
        });

        CreditRequest request = service.submit("evt-client", new BigDecimal("12000"), 24, Channel.TELEGRAM);
        relay.flush();

        ArgumentCaptor<String> value = ArgumentCaptor.forClass(String.class);
        verify(kafka).send(eq("credit.request.created"), eq(request.getReference()), value.capture());
        assertTrue(presentEnBase.get(), "l'evenement doit partir apres l'enregistrement en base");
        assertTrue(value.getValue().contains("CREDIT_REQUEST_CREATED"));
        assertTrue(value.getValue().contains("\"eventId\""));
        assertTrue(value.getValue().contains(request.getReference()));
    }

    @Test
    void laDecisionPublieUnEvenementAvecUnIdentifiantUnique() {
        when(kafka.send(anyString(), anyString(), anyString())).thenReturn(CompletableFuture.completedFuture(null));
        CreditRequest request = service.submit("evt-client2", new BigDecimal("9000"), 12, Channel.ANGULAR);

        service.decide(request.getReference(), CreditStatus.REFUSED, "Revenus insuffisants", "conseiller1");
        relay.flush();

        ArgumentCaptor<String> value = ArgumentCaptor.forClass(String.class);
        verify(kafka).send(eq("credit.request.decided"), eq(request.getReference()), value.capture());
        assertTrue(value.getValue().contains("CREDIT_REQUEST_DECIDED"));
        assertTrue(value.getValue().contains("Revenus insuffisants"));
        assertTrue(value.getValue().contains("REFUSED"));
    }

    @Test
    void uneDecisionRefuseeNePublieRien() {
        when(kafka.send(anyString(), anyString(), anyString())).thenReturn(CompletableFuture.completedFuture(null));
        CreditRequest request = service.submit("evt-client3", new BigDecimal("9000"), 12, Channel.ANGULAR);
        service.decide(request.getReference(), CreditStatus.ACCEPTED, "ok", "conseiller1");
        relay.flush();
        clearInvocations(kafka);

        assertThrows(RuntimeException.class,
                () -> service.decide(request.getReference(), CreditStatus.REFUSED, "x", "conseiller2"));
        relay.flush();

        verify(kafka, never()).send(anyString(), anyString(), anyString());
    }

    @Test
    void siKafkaEstIndisponibleLEvenementEstConserveEtRepublieEnsuite() {
        relay.flush(); // vide les evenements laisses par les autres tests
        when(kafka.send(anyString(), anyString(), anyString()))
                .thenReturn(CompletableFuture.failedFuture(new RuntimeException("Kafka down")));

        CreditRequest request = service.submit("evt-client4", new BigDecimal("15000"), 36, Channel.ANGULAR);
        relay.flush();
        assertTrue(repository.findByReference(request.getReference()).isPresent(), "la demande existe malgre la panne");
        assertEquals(1, relay.pending(), "l'evenement attend dans l'outbox");

        reset(kafka);
        when(kafka.send(anyString(), anyString(), anyString())).thenReturn(CompletableFuture.completedFuture(null));
        relay.flush();

        verify(kafka).send(eq("credit.request.created"), eq(request.getReference()), anyString());
        assertEquals(0, relay.pending(), "l'evenement a ete republie une fois Kafka revenu");
    }
}
