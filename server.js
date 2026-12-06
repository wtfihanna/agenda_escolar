require('dotenv').config();
const express = require('express');
const session = require('express-session');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Conexão com MySQL
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'agenda_escolar',
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: true
});

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'segredo-agenda-etec',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 4 // 4 horas
    }
  })
);

// Middleware de proteção de rota
function exigirAutenticacao(req, res, next) {
  if (!req.session.aluno) {
    return res.status(401).json({ erro: 'Acesso não autorizado. Faça login.' });
  }
  next();
}

// Proteção da página agenda.html antes de servir estáticos
app.get('/agenda.html', (req, res, next) => {
  if (!req.session.aluno) {
    return res.redirect('/index.html');
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// ================= ROTAS DE AUTENTICAÇÃO =================

// RN01: Cadastro de aluno
app.post('/api/cadastro', async (req, res) => {
  try {
    const { nome, email, senha } = req.body;

    if (!nome || !nome.trim() || !email || !email.trim() || !senha || !senha.trim()) {
      return res.status(400).json({ erro: 'Preencha nome, e-mail e senha.' });
    }

    const emailFormatado = email.trim().toLowerCase();
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regexEmail.test(emailFormatado)) {
      return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }

    if (senha.length < 4) {
      return res.status(400).json({ erro: 'A senha deve ter pelo menos 4 caracteres.' });
    }

    const [existente] = await pool.query('SELECT id FROM alunos WHERE email = ?', [emailFormatado]);
    if (existente.length > 0) {
      return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
    }

    const senhaHash = await bcrypt.hash(senha, 10);
    await pool.query(
      'INSERT INTO alunos (nome, email, senha_hash) VALUES (?, ?, ?)',
      [nome.trim(), emailFormatado, senhaHash]
    );

    return res.status(201).json({ mensagem: 'Conta criada com sucesso! Faça login para continuar.' });
  } catch (err) {
    console.error('Erro no cadastro:', err);
    return res.status(500).json({ erro: 'Erro interno ao cadastrar aluno.' });
  }
});

// RN02: Login
app.post('/api/login', async (req, res) => {
  try {
    const { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({ erro: 'Informe e-mail e senha.' });
    }

    const emailFormatado = email.trim().toLowerCase();
    const [rows] = await pool.query('SELECT * FROM alunos WHERE email = ?', [emailFormatado]);

    if (rows.length === 0) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }

    const aluno = rows[0];
    const senhaValida = await bcrypt.compare(senha, aluno.senha_hash);

    if (!senhaValida) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }

    req.session.aluno = {
      id: aluno.id,
      nome: aluno.nome,
      email: aluno.email
    };

    return res.json({ mensagem: 'Login realizado com sucesso.', aluno: req.session.aluno });
  } catch (err) {
    console.error('Erro no login:', err);
    return res.status(500).json({ erro: 'Erro interno ao realizar login.' });
  }
});

// Dados do aluno logado
app.get('/api/me', exigirAutenticacao, (req, res) => {
  res.json({ aluno: req.session.aluno });
});

// RN02: Sair
app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ mensagem: 'Sessão encerrada.' });
  });
});

// ================= ROTAS DE TAREFAS =================

function validarTarefa(body) {
  const { titulo, tipo, data_entrega } = body;
  const tiposPermitidos = ['Prova', 'Trabalho', 'Outra'];

  if (!titulo || !titulo.trim()) {
    return 'O título da tarefa é obrigatório.';
  }
  if (!tiposPermitidos.includes(tipo)) {
    return 'Selecione um tipo válido: Prova, Trabalho ou Outra.';
  }
  if (!data_entrega || !/^\d{4}-\d{2}-\d{2}$/.test(data_entrega)) {
    return 'Informe uma data de entrega válida.';
  }
  const dataObj = new Date(`${data_entrega}T00:00:00`);
  if (Number.isNaN(dataObj.getTime())) {
    return 'Data de entrega inválida.';
  }
  return null;
}

// RN04: Consultar tarefas do aluno logado em ordem crescente de data
app.get('/api/tarefas', exigirAutenticacao, async (req, res) => {
  try {
    const alunoId = req.session.aluno.id;
    const [tarefas] = await pool.query(
      `SELECT id, titulo, tipo, DATE_FORMAT(data_entrega, '%Y-%m-%d') AS data_entrega, descricao, lembrete
       FROM tarefas
       WHERE aluno_id = ?
       ORDER BY data_entrega ASC, id ASC`,
      [alunoId]
    );
    return res.json({ tarefas });
  } catch (err) {
    console.error('Erro ao listar tarefas:', err);
    return res.status(500).json({ erro: 'Erro ao carregar tarefas.' });
  }
});

// RN03 e RN06: Cadastrar tarefa
app.post('/api/tarefas', exigirAutenticacao, async (req, res) => {
  try {
    const erroValidacao = validarTarefa(req.body);
    if (erroValidacao) {
      return res.status(400).json({ erro: erroValidacao });
    }

    const alunoId = req.session.aluno.id;
    const { titulo, tipo, data_entrega, descricao, lembrete } = req.body;
    const lembreteFlag = lembrete ? 1 : 0;

    const [resultado] = await pool.query(
      `INSERT INTO tarefas (aluno_id, titulo, tipo, data_entrega, descricao, lembrete)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [alunoId, titulo.trim(), tipo, data_entrega, descricao ? descricao.trim() : null, lembreteFlag]
    );

    return res.status(201).json({
      mensagem: 'Tarefa salva com sucesso!',
      tarefa: {
        id: resultado.insertId,
        titulo: titulo.trim(),
        tipo,
        data_entrega,
        descricao: descricao ? descricao.trim() : '',
        lembrete: lembreteFlag
      }
    });
  } catch (err) {
    console.error('Erro ao criar tarefa:', err);
    return res.status(500).json({ erro: 'Erro ao salvar tarefa.' });
  }
});

// RN05 e RN06: Editar tarefa (somente do próprio aluno)
app.put('/api/tarefas/:id', exigirAutenticacao, async (req, res) => {
  try {
    const erroValidacao = validarTarefa(req.body);
    if (erroValidacao) {
      return res.status(400).json({ erro: erroValidacao });
    }

    const alunoId = req.session.aluno.id;
    const tarefaId = Number(req.params.id);
    const { titulo, tipo, data_entrega, descricao, lembrete } = req.body;
    const lembreteFlag = lembrete ? 1 : 0;

    const [resultado] = await pool.query(
      `UPDATE tarefas
       SET titulo = ?, tipo = ?, data_entrega = ?, descricao = ?, lembrete = ?
       WHERE id = ? AND aluno_id = ?`,
      [titulo.trim(), tipo, data_entrega, descricao ? descricao.trim() : null, lembreteFlag, tarefaId, alunoId]
    );

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ erro: 'Tarefa não encontrada ou sem permissão.' });
    }

    return res.json({
      mensagem: 'Tarefa atualizada com sucesso!',
      tarefa: {
        id: tarefaId,
        titulo: titulo.trim(),
        tipo,
        data_entrega,
        descricao: descricao ? descricao.trim() : '',
        lembrete: lembreteFlag
      }
    });
  } catch (err) {
    console.error('Erro ao editar tarefa:', err);
    return res.status(500).json({ erro: 'Erro ao atualizar tarefa.' });
  }
});

// RN05: Excluir tarefa (somente do próprio aluno)
app.delete('/api/tarefas/:id', exigirAutenticacao, async (req, res) => {
  try {
    const alunoId = req.session.aluno.id;
    const tarefaId = Number(req.params.id);

    const [resultado] = await pool.query(
      'DELETE FROM tarefas WHERE id = ? AND aluno_id = ?',
      [tarefaId, alunoId]
    );

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ erro: 'Tarefa não encontrada ou sem permissão.' });
    }

    return res.json({ mensagem: 'Tarefa excluída com sucesso.' });
  } catch (err) {
    console.error('Erro ao excluir tarefa:', err);
    return res.status(500).json({ erro: 'Erro ao excluir tarefa.' });
  }
});

app.listen(PORT, async () => {
  try {
    await pool.query('SELECT 1');
    console.log(`Servidor rodando em http://localhost:${PORT} (MySQL conectado)`);
  } catch (err) {
    console.error('Aviso: Servidor iniciado, mas houve erro ao conectar no MySQL:', err.message);
  }
});