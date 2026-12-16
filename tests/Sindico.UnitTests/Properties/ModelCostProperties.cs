using Sindico.Conversation.Domain;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class ModelCostProperties
{
    private static readonly ModelPrice Price = new() { Input = 2m, Output = 10m, CacheRead = 0.1m, CacheWrite = 2.5m, CacheWriteHour = 4m };

    private static ModelTokens Tokens(uint input, uint output, uint read, uint minutes, uint hour) => new(input, output, read, minutes, hour);

    /// <summary>
    ///     Verifies that what two calls cost together is the sum of what each cost, so the spending of a month is the
    ///     sum of its calls whatever way they are grouped.
    /// </summary>
    [Property]
    public bool The_cost_of_calls_adds_up(uint i1, uint o1, uint r1, uint m1, uint h1, uint i2, uint o2, uint r2, uint m2, uint h2) =>
        Price.Dollars(new ModelTokens((long)i1 + i2, (long)o1 + o2, (long)r1 + r2, (long)m1 + m2, (long)h1 + h2))
        == Price.Dollars(Tokens(i1, o1, r1, m1, h1)) + Price.Dollars(Tokens(i2, o2, r2, m2, h2));

    /// <summary>
    ///     Verifies that reading a token from the cache never costs more than paying it in full, and that writing it
    ///     to the cache always costs more, for one hour more than for five minutes.
    /// </summary>
    [Property]
    public bool The_cache_is_cheaper_to_read_and_dearer_to_write_than_the_input(uint tokens) =>
        Price.Dollars(Tokens(0, 0, tokens, 0, 0)) <= Price.Dollars(Tokens(tokens, 0, 0, 0, 0))
        && Price.Dollars(Tokens(tokens, 0, 0, 0, 0)) <= Price.Dollars(Tokens(0, 0, 0, tokens, 0))
        && Price.Dollars(Tokens(0, 0, 0, tokens, 0)) <= Price.Dollars(Tokens(0, 0, 0, 0, tokens))
        && Price.Dollars(Tokens(tokens, tokens, tokens, tokens, tokens)) >= 0;
}
