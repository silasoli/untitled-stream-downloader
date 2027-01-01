# Untitled Stream Downloader

[English](README.md) | **Português**

Um app que roda só no seu computador e guarda as faixas de um projeto do
[untitled.stream](https://untitled.stream) a que você tem acesso, para uso
pessoal.

![O app baixando um projeto: o progresso à esquerda e o estado de cada faixa à direita](docs/images/downloading.webp)

**Este é um projeto de estudante, feito para aprender.** Não tem fins
lucrativos nem comerciais: o autor não vende, não cobra e não ganha nada com
ele.

**O código é aberto, e você pode fazer o que quiser com ele**: baixar, usar,
mudar, compartilhar, vender ou criar algo novo a partir dele. Só é preciso
[dar o crédito ao autor](#licença-e-créditos).
[Contribuições](#como-contribuir) são bem-vindas.

Ele não foi feito para explorar vulnerabilidades, invadir nada nem ajudar
ninguém a cometer crimes. Veja [Uso responsável](#uso-responsável).

- Escolha quais faixas baixar, onde salvar e o nome da pasta.
- Acompanhe cada faixa ao vivo, cancele quando quiser e tente de novo as que
  falharem.
- Rode outra vez para completar um projeto: o que já está salvo é pulado.
- Use no tema escuro ou no claro.

## Instalar e abrir

Você precisa do [Git](https://git-scm.com) e do [Node.js](https://nodejs.org)
22.15 ou mais novo. No terminal:

```bash
git clone https://github.com/silasoli/untitled-stream-downloader.git
cd untitled-stream-downloader
npm run setup
npm start
```

Depois, abra <http://localhost:3000>. Para fechar o app, aperte `Ctrl+C` no
terminal. Da próxima vez, basta o `npm start`.

## Baixar um projeto

### 1. Consiga a lista

Abra o projeto no seu navegador, recarregue a página e clique na capa para
abrir as faixas. No app, "Como conseguir a lista" tem o botão "Copiar script", e
"Saber mais" mostra cada passo com imagens.

![O passo a passo do app, no passo de colar o script no console](docs/images/steps.webp)

Cole o script no console (`F12`) da página do projeto. Ele clica nas faixas, uma
por uma, e no fim mostra uma linha que começa com `{`. Copie a linha inteira.

O script clica no site por você, e usá-lo é responsabilidade sua. Se o site
pedir uma verificação, pare o script. O app nunca tenta passar por uma.

### 2. Cole, escolha e baixe

Cole a linha no campo "Cole aqui a lista do projeto". Depois, escolha as faixas,
o lugar ("Salvar em") e o nome da pasta ("Nome da pasta"). Se você não mudar
nada, as faixas vão para uma pasta com o nome do projeto, dentro de
`downloads/`, na pasta deste repositório.

![A lista colada: o destino à esquerda e as faixas para escolher à direita](docs/images/choosing.webp)

Aperte "Baixar projeto". No fim, um resumo diz o que foi salvo e onde.

### Não compartilhe a lista

A lista tem links que abrem as faixas sem senha, por cerca de 3 horas. **Não a
envie para ninguém nem a cole em uma issue.** Use só listas que você mesmo
copiou. O app guarda os links na memória, nunca no disco.

### Completar um projeto

Algumas faixas falharam, ou o download foi interrompido? Enquanto os links
valerem, use "Tentar de novo". Depois disso, consiga uma lista nova e cole com o
mesmo lugar e o mesmo nome: só o que falta é baixado.

### Quando algo dá errado

| O que aparece | O que fazer |
| --- | --- |
| Faltam faixas na lista | Rode o script de novo e cole a lista nova: o app junta as duas. Ou desmarque essas faixas |
| O link de uma faixa venceu | Recarregue a página do projeto, rode o script de novo e cole a lista nova |
| Todas as faixas falham | Abra o app com `npm start`. Assim o Node confia nos certificados do seu sistema, o que é preciso com antivírus que inspecionam HTTPS |
| Não consegue salvar na pasta | Confira o espaço em disco, as permissões e o caminho em "Salvar em" |

## Uso responsável

Este projeto existe para estudo e para você guardar uma cópia pessoal de músicas
a que já tem acesso. Ele **não** foi feito para explorar vulnerabilidades, atacar
o site, piratear música ou cometer qualquer crime, e o autor não apoia esses
usos.

O que ele não faz:

- Não quebra senhas, não abre projetos privados e não dá acesso a nada que você
  já não possa tocar no seu navegador.
- Não lê cookies, não esconde o que é e não passa por verificações. Quando o
  site pede uma, ele para.
- Não envia nem compartilha o que baixa.

O que depende de você:

- Seguir a lei do seu país e os termos de uso do site.
- Ter o direito de guardar uma cópia. O app não sabe se o dono de um projeto
  permite downloads: na dúvida, pergunte.

Se você encontrar um problema de segurança neste projeto, avise o autor sem
publicar links, tokens ou dados de outras pessoas.

## Como contribuir

Issues e pull requests são bem-vindos, em português ou em inglês. Para algo
grande, abra uma issue antes, para combinarmos a ideia.

| Pasta | O que é |
| --- | --- |
| [`downloader-api`](downloader-api) | A API: NestJS |
| [`downloader-app`](downloader-app) | A página: React, Vite e TanStack |
| [`specs`](specs) | O que cada função faz, e por quê (em inglês) |

Para desenvolver, rode cada projeto em um terminal e abra
<http://localhost:5173>:

```bash
npm run start:dev --prefix downloader-api
npm run dev --prefix downloader-app
```

Antes de um pull request, rode as checagens do projeto que você mudou:

```bash
# em downloader-api
npm run typecheck && npm run lint:check && npm run format:check && npm run test:unit && npm run test:int

# em downloader-app
npm run typecheck && npm run lint && npm run format:check && npm test
```

As convenções do código, das branches e dos commits estão em
[CLAUDE.md](CLAUDE.md), em inglês.

## Licença e créditos

[MIT](LICENSE) © 2026 [silasoli](https://github.com/silasoli).

Você pode usar, mudar, compartilhar e vender, em projetos pessoais ou
comerciais. Em troca, **mantenha o aviso de copyright e o texto da licença** nas
suas cópias. É isso que a licença exige.

Se você publicar algo feito com ele, por favor cite também o autor em um lugar
visível, por exemplo:

> Baseado no [Untitled Stream Downloader](https://github.com/silasoli/untitled-stream-downloader), de [silasoli](https://github.com/silasoli)

O autor mantém este projeto para estudo, sem lucro nem fim comercial. Isso
descreve o projeto, e não limita o que a licença permite a você.

A licença cobre este código, não as músicas. As faixas pertencem aos seus
artistas: baixe só o que você tem o direito de baixar e não redistribua sem a
permissão deles. Este projeto não tem ligação com o untitled.stream.
