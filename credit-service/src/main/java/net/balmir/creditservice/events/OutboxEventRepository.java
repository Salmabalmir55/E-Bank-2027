package net.balmir.creditservice.events;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

interface OutboxEventRepository extends JpaRepository<OutboxEvent, Long> {

    List<OutboxEvent> findTop100BySentAtIsNullOrderByIdAsc();

    long countBySentAtIsNull();
}
