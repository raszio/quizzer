# GG Awards

The live awards site of a group of friends: guests vote on their phones before the show, and the host reveals the results on New Year's Eve. Site copy is in Brazilian Portuguese; code and docs are in English.

## Language

### The awards

**Event**:
One edition of the awards, such as "GG Awards 2026", with its own **Contests**, **Guests** and closing time for voting. One Event is active: the one that opens when the address names no other.
_Avoid_: edition, ceremony, party
In Portuguese: Evento.

**Contest**:
One award of an **Event**, with a title and an optional subtitle and short description, which **Guests** decide by choosing one of its **Nominees**.
_Avoid_: category, award, poll
In Portuguese: Categoria.

**Nominee**:
One of the candidates of a **Contest**, with a name, a photo and an optional short text. A Nominee can also be a **Guest**.
_Avoid_: candidate, option
In Portuguese: Indicado.

### People

**Guest**:
A person invited to vote in an **Event**, identified by their phone number.
_Avoid_: user, voter, participant, friend
In Portuguese: Convidado.

**Host**:
The person who runs the **Show** and knows its password.
_Avoid_: admin, presenter, organizer
In Portuguese: Apresentador.

### Voting and results

**Choice**:
The **Nominee** a **Guest** has picked in a **Contest** but not sent yet. It is kept on the Guest's phone, can be changed, and does not count; sending it makes it a **Vote**.
_Avoid_: draft, selection, pending vote
In Portuguese: Escolha.

**Vote**:
A **Guest**'s final choice of one **Nominee** in one **Contest**. It cannot be changed, and each Guest has one per Contest.
_Avoid_: ballot, answer, pick
In Portuguese: Voto.

**Show**:
The presentation at `/show` that the **Host** advances step by step in front of the audience, from the opening to the closing screen and the **Banners** after it.
_Avoid_: slideshow, presentation, ceremony
In Portuguese: Apresentação.

**Reveal**:
The part of the **Show** that presents a **Contest**'s **Finalists** and then its **Winner**. Its result is fixed once it starts.
_Avoid_: results, announcement, countdown
In Portuguese: Revelação.

**Finalist**:
One of the four **Nominees** of a **Contest** with the most **Votes**, shown before the **Winner**. Chance decides between equal counts, so it also fills the places left when fewer than four have Votes. Every Winner is a Finalist, even when that makes more than four.
_Avoid_: runner-up, place, rank
In Portuguese: Indicado, as the Show calls them.

**Winner**:
The **Nominee** with the most **Votes** in a **Contest**. Nominees who share the highest count all win; a Contest without Votes has no Winner.
_Avoid_: 1st place, champion
In Portuguese: Vencedor.

**Grand Prize**:
The last award of an **Event**, for the person with the most **Votes** in all its **Contests** together. The same name is the same person; people who share the highest count all win. It adds up the results fixed by the **Reveals**, so nobody votes in it, and the **Show** presents it once every Contest is counted.
_Avoid_: overall winner, final award, Contest
In Portuguese: Grande Prêmio.

**Banner**:
A person who is a **Winner**, won the **Grand Prize** or is another **Guest**, with every award they won, if any. After the closing screen the **Show** plays the Banners in a loop, in the background of the party.
_Avoid_: slide, card
In Portuguese: Banner.
