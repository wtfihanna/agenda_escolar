let alunoAtual = null;
let tarefasCache = [];

const msgAgenda = document.getElementById('mensagem-agenda');
const formTarefa = document.getElementById('form-tarefa');
const tituloForm = document.getElementById('titulo-form-tarefa');
const inputId = document.getElementById('tarefa-id');
const inputTitulo = document.getElementById('titulo');
const selectTipo = document.getElementById('tipo');
const inputData = document.getElementById('data_entrega');
const inputDescricao = document.getElementById('descricao');
const checkLembrete = document.getElementById('lembrete');
const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');
const listaTarefasEl = document.getElementById('lista-tarefas');

const previaBox = document.getElementById('previa-lembrete');
const previaDestinatario = document.getElementById('previa-destinatario');
const previaTarefa = document.getElementById('previa-tarefa');
const previaData = document.getElementById('previa-data');

function exibirMensagem(texto, tipo) {
  msgAgenda.textContent = texto;
  msgAgenda.className = `mensagem ${tipo}`;
}

function formatarDataBR(dataISO) {
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}

function mostrarPreviaLembrete(tarefa) {
  if (tarefa && Number(tarefa.lembrete) === 1 && alunoAtual) {
    previaDestinatario.textContent = alunoAtual.email;
    previaTarefa.textContent = `${tarefa.titulo} (${tarefa.tipo})`;
    previaData.textContent = formatarDataBR(tarefa.data_entrega);
    previaBox.classList.add('ativo');
  } else {
    previaBox.classList.remove('ativo');
  }
}

function resetarFormulario() {
  formTarefa.reset();
  inputId.value = '';
  tituloForm.textContent = 'Nova tarefa';
  btnCancelarEdicao.style.display = 'none';
}

// Verifica sessão ativa
async function carregarUsuario() {
  try {
    const resp = await fetch('/api/me');
    if (!resp.ok) {
      window.location.href = '/index.html';
      return;
    }
    const dados = await resp.json();
    alunoAtual = dados.aluno;
    document.getElementById('nome-aluno').textContent = `Olá, ${alunoAtual.nome}`;
  } catch {
    window.location.href = '/index.html';
  }
}

// RN04: Renderizar tarefas ordenadas
async function carregarTarefas() {
  try {
    const resp = await fetch('/api/tarefas');
    if (resp.status === 401) {
      window.location.href = '/index.html';
      return;
    }
    const dados = await resp.json();
    tarefasCache = dados.tarefas || [];
    renderizarLista();
  } catch {
    exibirMensagem('Erro ao carregar tarefas.', 'erro');
  }
}

function renderizarLista() {
  listaTarefasEl.innerHTML = '';

  if (tarefasCache.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'estado-vazio';
    vazio.textContent = 'Você ainda não tem tarefas cadastradas';
    listaTarefasEl.appendChild(vazio);
    return;
  }

  tarefasCache.forEach((tarefa) => {
    const card = document.createElement('article');
    card.className = 'tarefa-card';

    const topo = document.createElement('div');
    topo.className = 'tarefa-topo';

    const h3 = document.createElement('h3');
    h3.textContent = tarefa.titulo;

    const badge = document.createElement('span');
    badge.className = 'badge-tipo';
    badge.textContent = tarefa.tipo;

    topo.appendChild(h3);
    topo.appendChild(badge);
    card.appendChild(topo);

    const dataEl = document.createElement('p');
    dataEl.className = 'tarefa-data';
    dataEl.textContent = `Entrega: ${formatarDataBR(tarefa.data_entrega)}`;
    card.appendChild(dataEl);

    if (tarefa.descricao) {
      const descEl = document.createElement('p');
      descEl.className = 'tarefa-descricao';
      descEl.textContent = tarefa.descricao;
      card.appendChild(descEl);
    }

    if (Number(tarefa.lembrete) === 1) {
      const lembEl = document.createElement('p');
      lembEl.className = 'status-lembrete';
      lembEl.textContent = 'Lembrete solicitado';
      card.appendChild(lembEl);
    }

    const acoes = document.createElement('div');
    acoes.className = 'card-acoes';

    const btnEditar = document.createElement('button');
    btnEditar.type = 'button';
    btnEditar.className = 'btn-edit';
    btnEditar.textContent = 'Editar';
    btnEditar.addEventListener('click', () => iniciarEdicao(tarefa));

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn-delete';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', () => excluirTarefa(tarefa.id, tarefa.titulo));

    acoes.appendChild(btnEditar);
    acoes.appendChild(btnExcluir);
    card.appendChild(acoes);

    listaTarefasEl.appendChild(card);
  });
}

// RN05: Reutiliza o formulário ao editar
function iniciarEdicao(tarefa) {
  tituloForm.textContent = 'Editar tarefa';
  inputId.value = tarefa.id;
  inputTitulo.value = tarefa.titulo;
  selectTipo.value = tarefa.tipo;
  inputData.value = tarefa.data_entrega;
  inputDescricao.value = tarefa.descricao || '';
  checkLembrete.checked = Number(tarefa.lembrete) === 1;
  btnCancelarEdicao.style.display = 'inline-flex';
  mostrarPreviaLembrete(tarefa);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

btnCancelarEdicao.addEventListener('click', () => {
  resetarFormulario();
  previaBox.classList.remove('ativo');
});

// Salvar nova tarefa ou edição
formTarefa.addEventListener('submit', async (e) => {
  e.preventDefault();

  const idEdicao = inputId.value;
  const payload = {
    titulo: inputTitulo.value.trim(),
    tipo: selectTipo.value,
    data_entrega: inputData.value,
    descricao: inputDescricao.value.trim(),
    lembrete: checkLembrete.checked
  };

  if (!payload.titulo || !payload.tipo || !payload.data_entrega) {
    exibirMensagem('Preencha título, tipo e data de entrega.', 'erro');
    return;
  }

  const url = idEdicao ? `/api/tarefas/${idEdicao}` : '/api/tarefas';
  const metodo = idEdicao ? 'PUT' : 'POST';

  try {
    const resp = await fetch(url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const dados = await resp.json();

    if (!resp.ok) {
      exibirMensagem(dados.erro || 'Erro ao salvar tarefa.', 'erro');
      return;
    }

    exibirMensagem(dados.mensagem, 'sucesso');
    mostrarPreviaLembrete(dados.tarefa);
    resetarFormulario();
    await carregarTarefas();
  } catch {
    exibirMensagem('Falha de comunicação com o servidor.', 'erro');
  }
});

// RN05: Exclusão com confirmação
async function excluirTarefa(id, titulo) {
  const confirmado = window.confirm(`Deseja realmente excluir a tarefa "${titulo}"?`);
  if (!confirmado) {
    return;
  }

  try {
    const resp = await fetch(`/api/tarefas/${id}`, { method: 'DELETE' });
    const dados = await resp.json();

    if (!resp.ok) {
      exibirMensagem(dados.erro || 'Erro ao excluir tarefa.', 'erro');
      return;
    }

    if (inputId.value === String(id)) {
      resetarFormulario();
    }
    exibirMensagem(dados.mensagem, 'sucesso');
    await carregarTarefas();
  } catch {
    exibirMensagem('Falha de comunicação com o servidor.', 'erro');
  }
}

// RN02: Sair
document.getElementById('btn-sair').addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/index.html';
});

// Inicialização
(async function init() {
  await carregarUsuario();
  await carregarTarefas();
})();
