using Sindico.Identity;
using Sindico.Identity.Domain;

namespace Sindico.UnitTests.Identity;

public class EmployeeTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("1")]
    [InlineData("doorman")]
    public void An_unknown_function_is_rejected_without_changing_the_contact(string? function)
    {
        var employee = new Employee(Guid.NewGuid(), DateTimeOffset.UnixEpoch);
        Assert.Null(employee.Update("Ana", "ana@example.test", "(51) 99999-0000", "Cleaning", null, false));

        var error = employee.Update("Caio", "caio@example.test", null, function, null, true);

        Assert.Same(IdentityErrors.InvalidEmployeeFunction, error);
        Assert.Equal(("Ana", EmployeeFunction.Cleaning, "5551999990000", false),
            (employee.Name, employee.JobFunction, employee.Phone, employee.ShowContact));
    }
}
