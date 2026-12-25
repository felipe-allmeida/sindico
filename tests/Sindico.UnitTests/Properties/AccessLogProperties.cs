using Sindico.Common.Audit;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class AccessLogProperties
{
    /// <summary>
    ///     Verifies that, for any list of people, the read is of somebody else exactly when the list holds anyone
    ///     other than the reader, however many times the reader is in it.
    /// </summary>
    [Property]
    public bool A_list_is_of_others_exactly_when_it_holds_someone_else(Guid reader, Guid[] others, byte timesReader)
    {
        var strangers = others.Where(o => o != reader).ToArray();
        var people = strangers.Concat(Enumerable.Repeat(reader, timesReader % 4)).ToArray();

        return PersonalRead.HoldsAnother(reader, people) == (strangers.Length > 0)
            && PersonalRead.HoldsAnother(null, people) == (people.Length > 0)
            && !PersonalRead.IsOfAnother(reader, reader)
            && strangers.All(s => PersonalRead.IsOfAnother(reader, s));
    }
}
