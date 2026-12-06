CREATE DATABASE IF NOT EXISTS agenda_escolar
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE agenda_escolar;

-- Tabela de Alunos (RN01)
CREATE TABLE IF NOT EXISTS alunos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de Tarefas (RN03, RN04, RN05, RN06)
CREATE TABLE IF NOT EXISTS tarefas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  aluno_id INT NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  tipo ENUM('Prova', 'Trabalho', 'Outra') NOT NULL,
  data_entrega DATE NOT NULL,
  descricao TEXT NULL,
  lembrete TINYINT(1) NOT NULL DEFAULT 0,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tarefas_aluno
    FOREIGN KEY (aluno_id) REFERENCES alunos(id)
    ON DELETE CASCADE
);

CREATE INDEX idx_tarefas_aluno_data ON tarefas (aluno_id, data_entrega);