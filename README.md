# QueDor

Sistema para **uma clínica** aplicar questionários clínicos validados aos pacientes e acompanhar os resultados.

> **Versão de teste online:** https://leomirafake1-glitch.github.io/que-dor-sistema/
> Os dados ficam no Supabase (esquema em `supabase/esquema.sql`). Cada push na `main` publica o site
> sozinho (`.github/workflows/publicar.yml`). Rodando no computador (`npm run dev`), o app guarda tudo
> no navegador, sem servidor.

## Como rodar

```powershell
npm install
npm run dev
```

Abra o endereço mostrado no terminal (normalmente http://localhost:5173).

- **Primeiro acesso:** crie o administrador **ou** clique em "Carregar exemplo para conhecer o sistema".
  O exemplo entra como `admin@exemplo.com`, com a senha de teste `exemplo123`. Todos os dados de exemplo são fictícios.
- `npm test` roda os testes; `npm run build` gera a versão de produção em `dist/`.

## O que tem

| Tela | O que faz |
|---|---|
| Pacientes | Lista, busca (a partir de 4 caracteres), cadastro, exclusão e envio de questionários por link (copiar, WhatsApp, e-mail) |
| Paciente → Resultados | Resumo em cartões com gráficos e evolução, histórico de cada questionário, impressão de tudo |
| Relatórios | Filtros por período, questionário, paciente e resultado |
| Equipe (admin) | Profissionais da clínica; quem é administrador |
| Questionários (admin) | Validados (travados), da clínica (editor com versões) e os que exigem licença |
| Configurações (admin) | Termo de consentimento, dados de exemplo, apagar tudo |
| Área do Paciente / Responder | O paciente aceita o termo e responde pelo link, que vale 7 dias |

## Questionários e direitos autorais

Os **validados** vêm com estrutura, valores, pontuação e faixas de resultado prontos e testados. **O texto das perguntas não vem
embutido**, porque pertence aos autores de cada instrumento. Ele é colado uma única vez pela clínica, em Questionários → "Texto oficial",
a partir da referência indicada. Só o texto muda; os valores e a pontuação continuam travados. Com o texto completo, o questionário
fica pronto para envio.

| Instrumento | Uso | Observação |
|---|---|---|
| Oswestry (ODI) | Clínico gratuito | Registrar no ePROVIDE (Mapi) |
| DN4 | Clínico gratuito | Direitos geridos pelo Mapi (ePROVIDE) |
| Pensamento Catastrófico (EPC) | Livre para uso clínico | |
| STarT Back (SBST-Brasil) | Livre (não comercial) | © Keele University |
| PSEQ | Livre | |
| SPADI-Brasil | Livre | |
| AOFAS tornozelo/retropé | Publicado | |
| Fibromialgia (ACR 2010) | Critérios publicados | Mapa corporal com 19 regiões |
| RAND-36 | Livre | No lugar do SF-36 |
| KOOS / HOOS | Livre (www.koos.nu) | No lugar do WOMAC |
| HAD, BPI, IAD/SOPA, WOMAC, SF-36 | **Exigem licença** | Cadastrar pelo editor depois de licenciar |

## Estrutura

```
src/
  dominio/       tipos e pontuação configurável
  questionarios/ instrumentos validados e suas pontuações (com testes)
  dados/         Repositorio (interface), RepositorioLocal, AutenticacaoLocal, exemplo
  telas/         páginas
  componentes/   tabela, mapa corporal, perguntas, cartões e gráficos
```

## Próximo passo: Supabase

As telas só conversam com a interface `Repositorio` (`src/dados/repositorio.ts`) e com a `Autenticacao`. Para ligar o Supabase:

1. Criar as tabelas `profissionais`, `pacientes`, `questionarios` (+ versões), `textos_oficiais`, `pedidos`, `respostas` e `termo`,
   com **RLS** (só a equipe logada lê e grava; o paciente nunca acessa as tabelas diretamente).
2. Implementar `RepositorioSupabase` e `AutenticacaoSupabase` com os mesmos métodos e trocar as instâncias em `src/App.tsx`.
3. Criar uma **função de borda** para o link do paciente: valida o token (expira em 7 dias), devolve só os questionários daquele pedido
   e grava a resposta, calculando a pontuação no servidor com o mesmo código de `src/questionarios`.
4. Envio real de e-mail/WhatsApp (opcional), registro de acesso (LGPD) e backup.
