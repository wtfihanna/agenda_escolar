# Agenda Escolar

Sistema web responsivo desenvolvido individualmente para organização de provas, trabalhos e tarefas escolares, com suporte a lembretes por e-mail simulados.

## Tecnologias Utilizadas
- **Front-end:** HTML5, CSS3 (Responsivo a partir de 360px), JavaScript (Fetch API e manipulação do DOM)
- **Back-end:** Node.js, Express, express-session, bcryptjs, dotenv
- **Banco de Dados:** MySQL (`mysql2`)

## Como Executar o Projeto

### 1. Preparar o Banco de Dados MySQL
1. Abra o MySQL Workbench ou terminal MySQL.
2. Execute o script localizado em `database/schema.sql` para criar o banco `agenda_escolar` e as tabelas `alunos` e `tarefas`.

### 2. Configurar Variáveis de Ambiente
1. Copie o arquivo `.env.example` e renomeie para `.env`.
2. Preencha `DB_USER` e `DB_PASSWORD` com suas credenciais locais do MySQL.

### 3. Instalar Dependências e Iniciar o Servidor
```bash
npm install
npm start
