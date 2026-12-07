# Sindico.Units

**Propósito.** As unidades do condomínio (bloco e número) e o vínculo de cada pessoa com a unidade (proprietário, inquilino ou morador).

**Limites.**
- Bloco e número são guardados normalizados (`UnitLabel.Normalize`) e são únicos no condomínio.
- `/units` devolve só os ids das pessoas. Nome e e-mail vêm de `/members`, que tem permissão própria.
- `/my/units` não pede permissão: cada pessoa vê as próprias unidades.
- Este módulo não conhece o Identity. Para saber se uma pessoa é do condomínio, pergunta a `IMemberDirectory`.

**Arquivos-chave.** `Domain/Unit.cs`, `Endpoints/Units/*`.
