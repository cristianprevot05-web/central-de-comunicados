// Campo de código de verificação: uma casa por número. Digitar avança, apagar volta, colar preenche
// tudo, setas andam entre as casas, e o celular sugere o código do e-mail (one-time-code).
// Cada número entra com um leve desfoque; código errado balança o campo. Respeita "reduzir movimento".

export function criarCampoCodigo(raiz, { tamanho = 6, grupo = 3, rotulo = 'Código de verificação', aoCompletar = () => {} } = {}) {
  raiz.classList.add('codigo');
  raiz.setAttribute('role', 'group');
  raiz.setAttribute('aria-label', rotulo);
  raiz.innerHTML = Array.from(
    { length: tamanho },
    (_, i) => `
    <span class="codigo-casa${grupo && i > 0 && i % grupo === 0 ? ' codigo-casa-grupo' : ''}" data-cheia="false">
      <input type="text" inputmode="numeric" autocomplete="${i === 0 ? 'one-time-code' : 'off'}" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="${rotulo}, número ${i + 1} de ${tamanho}">
      <span class="codigo-numero" aria-hidden="true"></span>
    </span>`,
  ).join('');

  const casas = [...raiz.querySelectorAll('input')];
  const numeros = [...raiz.querySelectorAll('.codigo-numero')];
  let valores = Array(tamanho).fill('');

  // Só avisa (e só confere o código) quando algum número mudou de verdade: um evento de digitação
  // que não muda nada não pode reenviar o mesmo código e gastar uma das 5 tentativas.
  function gravar(novos) {
    const mudou = novos.some((digito, i) => digito !== valores[i]);
    novos.forEach((digito, i) => {
      if (digito !== valores[i]) {
        numeros[i].replaceChildren();
        if (digito) {
          // Um elemento novo por número: a animação de entrada roda de novo a cada troca.
          const numero = document.createElement('span');
          numero.className = 'codigo-digito';
          numero.textContent = digito;
          numeros[i].append(numero);
        }
      }
      casas[i].value = digito;
      casas[i].parentElement.dataset.cheia = String(Boolean(digito));
    });
    valores = novos;
    if (!mudou) return;
    delete raiz.dataset.estado;
    if (valores.every(Boolean)) aoCompletar(valores.join(''));
  }

  function focar(i) {
    const casa = casas[Math.max(0, Math.min(tamanho - 1, i))];
    casa.focus();
    casa.select();
  }

  function preencherDesde(i, texto) {
    const digitos = texto.replace(/\D/g, '');
    if (!digitos) return;
    const novos = [...valores];
    let cursor = i;
    for (const digito of digitos) {
      if (cursor >= tamanho) break;
      novos[cursor] = digito;
      cursor += 1;
    }
    gravar(novos);
    focar(cursor);
  }

  raiz.addEventListener('input', (evento) => {
    const i = casas.indexOf(evento.target);
    if (i < 0) return;
    const anterior = valores[i];
    const bruto = evento.target.value;
    // Digitar numa casa já cheia (sem seleção) deixa os dois números: fica só o novo.
    const recortado = bruto.length > 1 && anterior && bruto.startsWith(anterior) ? bruto.slice(anterior.length) : bruto;
    const digitos = recortado.replace(/\D/g, '');
    if (!digitos) {
      if (!bruto && anterior) gravar(valores.map((v, j) => (j === i ? '' : v)));
      evento.target.value = valores[i];
      return;
    }
    if (digitos.length > 1) {
      preencherDesde(i, digitos);
      return;
    }
    gravar(valores.map((v, j) => (j === i ? digitos : v)));
    if (i < tamanho - 1) focar(i + 1);
  });

  raiz.addEventListener('keydown', (evento) => {
    const i = casas.indexOf(evento.target);
    if (i < 0) return;
    const acoes = {
      Backspace() {
        if (valores[i]) gravar(valores.map((v, j) => (j === i ? '' : v)));
        else if (i > 0) {
          gravar(valores.map((v, j) => (j === i - 1 ? '' : v)));
          focar(i - 1);
        }
      },
      Delete: () => gravar(valores.map((v, j) => (j === i ? '' : v))),
      ArrowLeft: () => focar(i - 1),
      ArrowRight: () => focar(i + 1),
      Home: () => focar(0),
      End: () => focar(tamanho - 1),
    };
    if (!acoes[evento.key]) return;
    evento.preventDefault();
    acoes[evento.key]();
  });

  raiz.addEventListener('paste', (evento) => {
    const i = casas.indexOf(evento.target);
    if (i < 0) return;
    evento.preventDefault();
    const digitos = (evento.clipboardData?.getData('text') || '').replace(/\D/g, '');
    preencherDesde(digitos.length >= tamanho ? 0 : i, digitos);
  });

  // Não deixa pular casas vazias: o foco volta para a primeira que falta.
  raiz.addEventListener('focusin', (evento) => {
    const i = casas.indexOf(evento.target);
    if (i < 0) return;
    const primeiraVazia = valores.findIndex((v) => !v);
    if (primeiraVazia !== -1 && primeiraVazia < i) focar(primeiraVazia);
    else evento.target.select();
  });

  return {
    valor: () => valores.join(''),
    focar: () => focar(Math.max(valores.findIndex((v) => !v), 0)),
    limpar() {
      gravar(Array(tamanho).fill(''));
      focar(0);
    },
    desativar(desativado) {
      casas.forEach((casa) => {
        casa.disabled = desativado;
      });
    },
    // "erro" balança o campo (a animação recomeça a cada erro); "ok" fica verde.
    estado(nome) {
      delete raiz.dataset.estado;
      if (!nome) return;
      void raiz.offsetWidth;
      raiz.dataset.estado = nome;
    },
  };
}
