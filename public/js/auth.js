const msgBox = document.getElementById('mensagem-auth');

function exibirMensagem(texto, tipo) {
  msgBox.textContent = texto;
  msgBox.className = `mensagem ${tipo}`;
}

// Formulário de Cadastro (RN01)
const formCadastro = document.getElementById('form-cadastro');
if (formCadastro) {
  formCadastro.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = document.getElementById('nome').value.trim();
    const email = document.getElementById('email').value.trim();
    const senha = document.getElementById('senha').value;

    if (!nome || !email || !senha) {
      exibirMensagem('Todos os campos são obrigatórios.', 'erro');
      return;
    }

    try {
      const resp = await fetch('/api/cadastro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, email, senha })
      });
      const dados = await resp.json();

      if (!resp.ok) {
        exibirMensagem(dados.erro || 'Erro ao cadastrar.', 'erro');
        return;
      }

      exibirMensagem(dados.mensagem, 'sucesso');
      formCadastro.reset();
      setTimeout(() => {
        window.location.href = '/index.html';
      }, 1500);
    } catch {
      exibirMensagem('Falha de comunicação com o servidor.', 'erro');
    }
  });
}

// Formulário de Login (RN02)
const formLogin = document.getElementById('form-login');
if (formLogin) {
  formLogin.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const senha = document.getElementById('senha').value;

    if (!email || !senha) {
      exibirMensagem('Preencha e-mail e senha.', 'erro');
      return;
    }

    try {
      const resp = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha })
      });
      const dados = await resp.json();

      if (!resp.ok) {
        exibirMensagem(dados.erro || 'Dados incorretos.', 'erro');
        return;
      }

      window.location.href = '/agenda.html';
    } catch {
      exibirMensagem('Falha de comunicação com o servidor.', 'erro');
    }
  });
}
