# Plano: equipe, convites, permissões e dados online

Status: **proposta para aprovação**. Nada de servidor foi construído. Cada fase só começa com o "ok" do dono.

## As decisões, em uma linha cada

| Pergunta | Recomendação | Por quê |
|---|---|---|
| Web ou desktop? | **Desktop como app principal**, web só para convidados (ver e comentar) mais tarde | O desktop guarda chaves no cofre do sistema (safeStorage), funciona offline e já tem a blindagem; o navegador é mais exposto |
| Onde ficam os dados? | **Supabase** (banco Postgres) na região **São Paulo** | Permissões checadas no próprio banco (RLS), login pronto (Google, Microsoft, código por e-mail), tempo real e arquivos; é código aberto |
| E a empresa que tem servidor próprio? | **O mesmo Supabase, instalado no servidor dela** (Docker) | Mesmo código, mesmo app; só muda o endereço. Firebase/Google Cloud não instala no servidor do cliente |
| Como trabalha cada um na sua máquina? | **Local primeiro**: cada computador tem sua cópia (como hoje) e sincroniza as mudanças | Funciona sem internet; quando volta, envia e recebe só o que mudou |
| Quem vê o quê? | **Papéis por espaço** (e, se precisar, por pipe ou seção) | A pessoa só baixa o que pode ver; o servidor recusa o resto, não só a tela |
| Convite | **Link ou código com validade**, enviado por WhatsApp ou e-mail | O trama não precisa mexer no WhatsApp: é só um link; quem abre faz login e entra com o papel já definido |

## Papéis

| Papel | Pode |
|---|---|
| Dono | Tudo, inclusive apagar o espaço e passar a posse |
| Admin | Convidar, tirar pessoas, mudar papéis (menos o do dono) |
| Editor | Criar e mudar elementos, cards, regras |
| Comentarista | Ver e comentar; mover card só se o pipe permitir |
| Leitor | Só ver |

Exemplo: sistema em desenvolvimento com 3 devs: os 3 são **Editor** no espaço do sistema e **Leitor** (ou nada) no espaço financeiro. O financeiro nem é baixado na máquina deles.

## Fases (cada uma é um pacote que você aprova)

### Fase 0: arquivo `.trama` cifrado (sem servidor)
- Exportar um ou mais espaços num arquivo que **só o trama abre**, cifrado com senha (o mesmo cofre AES-256 da página exportada).
- Mandar por e-mail ou WhatsApp; quem recebe abre no trama, digita a senha e escolhe "abrir como cópia" ou "juntar".
- Dá para escolher o papel dentro do arquivo (só ver ou editar a cópia).
- **Valor**: compartilhar já, com segurança, sem custo de servidor. **Risco**: baixo; não sincroniza sozinho.

### Fase 1: contas e espaço da equipe na nuvem
- Criar o projeto Supabase (São Paulo). Login com Google, Microsoft ou código por e-mail (o trama nunca guarda senha).
- Botão "Levar para a equipe" num espaço: ele passa a sincronizar.
- Barra com animação de progresso ao baixar ("Baixando Vendas… 240 de 310 cards").
- **Valor**: o time trabalha no mesmo espaço. **Custo**: plano pago do Supabase quando passar do gratuito (confirmar valor atual no site deles antes de contratar).

### Fase 2: convites e permissões de verdade
- Convite por link ou código (ex.: `TRAMA-7K3-Q9P`): validade (ex.: 7 dias), número de usos, papel definido, dá para cancelar.
- Regras de acesso no banco (RLS): cada pedido é checado no servidor.
- Cada máquina baixa só o que o papel permite.
- **Valor**: equipe de 10 pessoas com acesso certo. **Risco**: médio; é aqui que se testa mais.

### Fase 3: tempo real e histórico
- Ver quem está no quadro, cursores, cards mudando ao vivo, comentários com @menção.
- Registro de auditoria visível para o dono e o admin: quem mudou o quê e quando.
- Conflito: se dois mudam o mesmo campo, fica a última mudança e a outra vai para o histórico (nada some).

### Fase 4: servidor da empresa
- Pacote para o TI instalar no servidor próprio (Docker), com o login da empresa (Keycloak, Microsoft Entra ou Google Workspace, que o trama já conhece).
- O app só troca o endereço do servidor; o cofre e as permissões são os mesmos.

### Fase 5: acesso pelo navegador (opcional)
- Para convidados que não instalam o app: ver e comentar.
- Edição completa continua no desktop.

## Segurança em todas as fases
- Tudo trafega cifrado (HTTPS); chaves e sessão só no cofre do sistema (safeStorage), nunca em arquivo comum.
- Permissão checada no servidor (RLS), não só escondida na tela.
- Auditoria de quem entrou, convidou, mudou papel ou apagou.
- Opcional para espaços muito sensíveis: cifra de ponta a ponta (nem o servidor lê). Custo: a busca e a IA no servidor deixam de funcionar nesse espaço.
- Sair da equipe ou ser removido apaga a cópia daquele espaço na próxima abertura do app.

## Ordem sugerida
Fase 0 → 1 → 2 primeiro (é o que resolve "10 pessoas trabalhando juntas com segurança"). Fases 3, 4 e 5 quando houver cliente pedindo.
