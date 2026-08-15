CREATE DATABASE IF NOT EXISTS event_platform
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE event_platform;


-- roles: ORGANIZER cria/gerencia evento, CUSTOMER compra, GATE valida na entrada

-- usuarios
CREATE TABLE users (
    id CHAR(36) NOT NULL,
    keycloak_id VARCHAR(36) NOT NULL,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL,

    role ENUM(
        'ORGANIZER',
        'CUSTOMER',
        'GATE'
    ) NOT NULL,

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),
    UNIQUE KEY uk_users_email (email),
    UNIQUE KEY uk_users_keycloak_id (keycloak_id),
    INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- locais

CREATE TABLE venues (
    id CHAR(36) NOT NULL,

    name VARCHAR(200) NOT NULL,
    address VARCHAR(500),
    capacity INT UNSIGNED NOT NULL,

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    CONSTRAINT chk_venue_capacity
        CHECK (capacity > 0)
) ENGINE=InnoDB;

-- assentos fisicos do local (ex: Teatro ABC tem A1, A2, A3, B1, B2...)
-- x/y ficam guardados só pra desenhar o mapa no front

CREATE TABLE seats (
    id CHAR(36) NOT NULL,
    venue_id CHAR(36) NOT NULL,

    row_label VARCHAR(10) NOT NULL,
    seat_number INT UNSIGNED NOT NULL,
    label VARCHAR(20) NOT NULL,

    x DECIMAL(10,3) NOT NULL,
    y DECIMAL(10,3) NOT NULL,

    seat_type ENUM(
        'STANDARD',
        'VIP',
        'ACCESSIBLE'
    ) NOT NULL DEFAULT 'STANDARD',

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    UNIQUE KEY uk_seat_position (
        venue_id,
        row_label,
        seat_number
    ),

    INDEX idx_seats_venue (venue_id),

    CONSTRAINT fk_seats_venue
        FOREIGN KEY (venue_id)
        REFERENCES venues(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- eventos
-- type SEATED = assento marcado, GENERAL_ADMISSION = pista

CREATE TABLE events (
    id CHAR(36) NOT NULL,

    organizer_id CHAR(36) NOT NULL,

    venue_id CHAR(36),

    type ENUM(
        'SEATED',
        'GENERAL_ADMISSION'
    ) NOT NULL,

    external_id VARCHAR(100),
    external_source ENUM(
        'TMDB',
        'OTHER'
    ),

    title VARCHAR(255) NOT NULL,
    description TEXT,
    poster_url VARCHAR(1000),

    starts_at DATETIME(3) NOT NULL,
    ends_at DATETIME(3),

    status ENUM(
        'DRAFT',
        'PUBLISHED',
        'CANCELLED',
        'FINISHED'
    ) NOT NULL DEFAULT 'DRAFT',

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    INDEX idx_events_organizer (organizer_id),
    INDEX idx_events_venue (venue_id),
    INDEX idx_events_status (status),
    INDEX idx_events_starts_at (starts_at),

    INDEX idx_events_external (
        external_source,
        external_id
    ),

    -- busca por titulo/descricao via MATCH ... AGAINST (usa o indice, nao faz table scan)
    FULLTEXT INDEX ftx_events_title_description (title, description),

    CONSTRAINT fk_events_organizer
        FOREIGN KEY (organizer_id)
        REFERENCES users(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_events_venue
        FOREIGN KEY (venue_id)
        REFERENCES venues(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,

    CONSTRAINT chk_event_dates
        CHECK (
            ends_at IS NULL
            OR ends_at > starts_at
        )
) ENGINE=InnoDB;


-- tipos de ingresso (pista/pista premium/camarote, ou plateia inteira/meia/VIP no SEATED)

CREATE TABLE ticket_types (
    id CHAR(36) NOT NULL,

    event_id CHAR(36) NOT NULL,

    name VARCHAR(150) NOT NULL,
    description VARCHAR(500),

    price DECIMAL(10,2) NOT NULL,

    capacity INT UNSIGNED NOT NULL,
    available_quantity INT UNSIGNED NOT NULL,

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    INDEX idx_ticket_types_event (event_id),

    CONSTRAINT fk_ticket_types_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_ticket_type_price
        CHECK (price >= 0),

    CONSTRAINT chk_ticket_type_capacity
        CHECK (capacity > 0),

    CONSTRAINT chk_ticket_type_available
        CHECK (
            available_quantity <= capacity
        )
) ENGINE=InnoDB;


-- liga o assento fisico ao evento. o mesmo A10 pode aparecer em vários
-- eventos, cada um com seu ticket_type/status próprio
-- UNIQUE(event_id, seat_id) evita duplicar o assento dentro do mesmo evento

CREATE TABLE event_seats (
    id CHAR(36) NOT NULL,

    event_id CHAR(36) NOT NULL,
    seat_id CHAR(36) NOT NULL,

    ticket_type_id CHAR(36),

    status ENUM(
        'AVAILABLE',
        'HELD',
        'SOLD'
    ) NOT NULL DEFAULT 'AVAILABLE',

    held_until DATETIME(3),

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    UNIQUE KEY uk_event_seat (
        event_id,
        seat_id
    ),

    INDEX idx_event_seats_event (event_id),
    INDEX idx_event_seats_seat (seat_id),
    INDEX idx_event_seats_status (status),
    INDEX idx_event_seats_held_until (held_until),

    CONSTRAINT fk_event_seats_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_event_seats_seat
        FOREIGN KEY (seat_id)
        REFERENCES seats(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_event_seats_ticket_type
        FOREIGN KEY (ticket_type_id)
        REFERENCES ticket_types(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;


-- reservas (checkout). PENDING = segurando o item, CONFIRMED = pago,
-- EXPIRED = estourou o tempo, CANCELLED = usuário cancelou

CREATE TABLE reservations (
    id CHAR(36) NOT NULL,

    user_id CHAR(36) NOT NULL,
    event_id CHAR(36) NOT NULL,

    status ENUM(
        'PENDING',
        'CONFIRMED',
        'EXPIRED',
        'CANCELLED'
    ) NOT NULL DEFAULT 'PENDING',

    total_amount DECIMAL(10,2) NOT NULL,

    expires_at DATETIME(3),

    idempotency_key VARCHAR(255),

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    UNIQUE KEY uk_reservation_idempotency (
        user_id,
        idempotency_key
    ),

    INDEX idx_reservations_user (user_id),
    INDEX idx_reservations_event (event_id),
    INDEX idx_reservations_status (status),
    INDEX idx_reservations_expires (expires_at),

    CONSTRAINT fk_reservations_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_reservations_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT chk_reservation_amount
        CHECK (total_amount >= 0)
) ENGINE=InnoDB;

-- itens da reserva, principalmente pra GENERAL_ADMISSION
-- (ex: 3x Pista + 1x Camarote numa mesma reserva)

CREATE TABLE reservation_items (
    id CHAR(36) NOT NULL,

    reservation_id CHAR(36) NOT NULL,
    ticket_type_id CHAR(36) NOT NULL,

    quantity INT UNSIGNED NOT NULL,

    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(10,2) NOT NULL,

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    INDEX idx_reservation_items_reservation (
        reservation_id
    ),

    INDEX idx_reservation_items_ticket_type (
        ticket_type_id
    ),

    CONSTRAINT fk_reservation_items_reservation
        FOREIGN KEY (reservation_id)
        REFERENCES reservations(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_reservation_items_ticket_type
        FOREIGN KEY (ticket_type_id)
        REFERENCES ticket_types(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT chk_reservation_item_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_reservation_item_price
        CHECK (
            unit_price >= 0
            AND total_price >= 0
        )
) ENGINE=InnoDB;


-- assentos de uma reserva (só faz sentido pra SEATED)
-- quem impede vender o mesmo assento duas vezes AO MESMO TEMPO e' o UPDATE atomico
-- em event_seats.status (WHERE status='AVAILABLE'), nao uma constraint aqui.
-- Um mesmo event_seat_id pode aparecer em varias linhas ao longo do tempo (hold
-- expirado, reserva cancelada e o assento reservado de novo depois) - por isso
-- nao tem UNIQUE em event_seat_id, so' indice pra consulta.

CREATE TABLE reservation_seats (
    id CHAR(36) NOT NULL,

    reservation_id CHAR(36) NOT NULL,
    event_seat_id CHAR(36) NOT NULL,

    price DECIMAL(10,2) NOT NULL,

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    INDEX idx_reservation_seats_event_seat (
        event_seat_id
    ),

    INDEX idx_reservation_seats_reservation (
        reservation_id
    ),

    CONSTRAINT fk_reservation_seats_reservation
        FOREIGN KEY (reservation_id)
        REFERENCES reservations(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_reservation_seats_event_seat
        FOREIGN KEY (event_seat_id)
        REFERENCES event_seats(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT chk_reservation_seat_price
        CHECK (price >= 0)
) ENGINE=InnoDB;


-- pagamentos

CREATE TABLE payments (
    id CHAR(36) NOT NULL,

    reservation_id CHAR(36) NOT NULL,

    status ENUM(
        'PENDING',
        'APPROVED',
        'DECLINED'
    ) NOT NULL DEFAULT 'PENDING',

    amount DECIMAL(10,2) NOT NULL,

    provider VARCHAR(50) NOT NULL DEFAULT 'FAKE',

    transaction_id VARCHAR(255),

    idempotency_key VARCHAR(255),

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    UNIQUE KEY uk_payment_reservation (
        reservation_id
    ),

    UNIQUE KEY uk_payment_transaction (
        transaction_id
    ),

    INDEX idx_payments_status (status),

    CONSTRAINT fk_payments_reservation
        FOREIGN KEY (reservation_id)
        REFERENCES reservations(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_payment_amount
        CHECK (amount >= 0)
) ENGINE=InnoDB;


-- cada linha aqui é UM ingresso. pista fica com event_seat_id NULL,
-- assento marcado aponta pro event_seat correspondente.
-- code é o identificador usado na hora de validar na entrada

CREATE TABLE tickets (
    id CHAR(36) NOT NULL,

    reservation_id CHAR(36) NOT NULL,
    event_id CHAR(36) NOT NULL,
    ticket_type_id CHAR(36) NOT NULL,

    event_seat_id CHAR(36),

    code VARCHAR(255) NOT NULL,

    status ENUM(
        'VALID',
        'USED',
        'CANCELLED'
    ) NOT NULL DEFAULT 'VALID',

    checked_in_at DATETIME(3),

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    UNIQUE KEY uk_ticket_code (code),

    INDEX idx_tickets_reservation (reservation_id),
    INDEX idx_tickets_event (event_id),
    INDEX idx_tickets_type (ticket_type_id),
    INDEX idx_tickets_event_seat (event_seat_id),
    INDEX idx_tickets_status (status),

    CONSTRAINT fk_tickets_reservation
        FOREIGN KEY (reservation_id)
        REFERENCES reservations(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_tickets_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_tickets_ticket_type
        FOREIGN KEY (ticket_type_id)
        REFERENCES ticket_types(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_tickets_event_seat
        FOREIGN KEY (event_seat_id)
        REFERENCES event_seats(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;


-- link de compartilhamento do ingresso (/tickets/share/{token})
-- guardamos só o hash do token, nunca o token em texto puro

CREATE TABLE ticket_shares (
    id CHAR(36) NOT NULL,

    ticket_id CHAR(36) NOT NULL,

    token_hash CHAR(64) NOT NULL,

    expires_at DATETIME(3),

    revoked_at DATETIME(3),

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    UNIQUE KEY uk_ticket_share_token (
        token_hash
    ),

    INDEX idx_ticket_shares_ticket (
        ticket_id
    ),

    CONSTRAINT fk_ticket_shares_ticket
        FOREIGN KEY (ticket_id)
        REFERENCES tickets(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;


-- histórico de toda tentativa de validação na catraca, boa ou ruim

CREATE TABLE check_ins (
    id CHAR(36) NOT NULL,

    ticket_id CHAR(36),
    event_id CHAR(36) NOT NULL,
    gate_user_id CHAR(36) NOT NULL,

    result ENUM(
        'VALID',
        'ALREADY_USED',
        'INVALID',
        'WRONG_EVENT'
    ) NOT NULL,

    scanned_code VARCHAR(255),

    scanned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    INDEX idx_checkins_ticket (ticket_id),
    INDEX idx_checkins_event (event_id),
    INDEX idx_checkins_gate_user (gate_user_id),
    INDEX idx_checkins_scanned_at (scanned_at),

    CONSTRAINT fk_checkins_ticket
        FOREIGN KEY (ticket_id)
        REFERENCES tickets(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,

    CONSTRAINT fk_checkins_event
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_checkins_gate_user
        FOREIGN KEY (gate_user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;


-- log de auditoria

CREATE TABLE audit_logs (
    id CHAR(36) NOT NULL,

    user_id CHAR(36),

    action VARCHAR(100) NOT NULL,
    entity VARCHAR(100) NOT NULL,
    entity_id CHAR(36),

    metadata JSON,

    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (id),

    INDEX idx_audit_user (user_id),
    INDEX idx_audit_entity (entity, entity_id),
    INDEX idx_audit_created (created_at),

    CONSTRAINT fk_audit_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;