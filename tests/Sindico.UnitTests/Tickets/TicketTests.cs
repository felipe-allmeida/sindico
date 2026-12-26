using Sindico.Tickets;
using Sindico.Tickets.Domain;

namespace Sindico.UnitTests.Tickets;

public class TicketTests
{
    /// <summary>
    ///     Monday, 7 December 2026, 10:00 in Brasília.
    /// </summary>
    private static readonly DateTimeOffset Monday10 = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);

    private static readonly Guid Resident = Guid.CreateVersion7();

    private static Ticket Opened() => Ticket.Open(Resident, " Vazamento na garagem ", "Maintenance", Monday10).Value!;

    [Fact]
    public void A_new_request_waits_for_the_team_with_a_four_business_hour_deadline()
    {
        var ticket = Opened();

        Assert.Equal((Resident, "Vazamento na garagem", TicketCategory.Maintenance, TicketStatus.Open),
            (ticket.OpenedByUserId, ticket.Subject, ticket.Category, ticket.Status));
        Assert.Equal((Monday10, Monday10.AddHours(4), Monday10), (ticket.OpenedAt, ticket.ResponseDueAt, ticket.LastActivityAt));
        Assert.Null(ticket.FirstResponseAt);
        Assert.Null(ticket.ResolvedAt);
        Assert.NotEqual(Guid.Empty, ticket.Id);
    }

    [Fact]
    public void A_request_is_not_urgent_unless_opened_as_urgent_and_nobody_is_alerted_yet()
    {
        var common = Opened();
        var urgent = Ticket.Open(Resident, "Cheiro de gás", "Maintenance", Monday10, urgent: true).Value!;

        Assert.False(common.Urgent);
        Assert.True(urgent.Urgent);
        Assert.Null(urgent.AlertedAt);
        Assert.Equal(common.ResponseDueAt, urgent.ResponseDueAt);
    }

    [Fact]
    public void Only_the_first_alert_is_kept()
    {
        var ticket = Ticket.Open(Resident, "Cheiro de gás", "Maintenance", Monday10, urgent: true).Value!;

        ticket.RecordAlert(Monday10.AddMinutes(1));
        ticket.RecordAlert(Monday10.AddMinutes(5));

        Assert.Equal(Monday10.AddMinutes(1), ticket.AlertedAt);
    }

    [Fact]
    public void The_team_marks_and_unmarks_a_request_as_urgent_without_touching_the_alert_or_the_deadline()
    {
        var ticket = Ticket.Open(Resident, "Cheiro de gás", "Maintenance", Monday10, urgent: true).Value!;
        ticket.RecordAlert(Monday10.AddMinutes(1));
        var due = ticket.ResponseDueAt;

        ticket.MarkUrgent(false);
        Assert.False(ticket.Urgent);
        ticket.MarkUrgent(true);

        Assert.True(ticket.Urgent);
        Assert.Equal((due, Monday10.AddMinutes(1)), (ticket.ResponseDueAt, ticket.AlertedAt));
    }

    [Fact]
    public void A_request_opened_at_night_is_due_the_next_morning()
    {
        var ticket = Ticket.Open(Resident, "Barulho", "Neighbors", Monday10.AddHours(12)).Value!;

        Assert.Equal(new DateTimeOffset(2026, 12, 8, 15, 0, 0, TimeSpan.Zero), ticket.ResponseDueAt);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    public void Subject_is_required(string? subject)
    {
        Assert.Same(TicketErrors.SubjectRequired, Ticket.Open(Resident, subject, "Other", Monday10).Error);
    }

    [Fact]
    public void Subject_has_a_maximum_length()
    {
        Assert.True(Ticket.Open(Resident, new string('a', Ticket.SubjectMaxLength), "Other", Monday10).IsSuccess);
        Assert.Same(TicketErrors.SubjectTooLong, Ticket.Open(Resident, new string('a', Ticket.SubjectMaxLength + 1), "Other", Monday10).Error);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("maintenance")]
    [InlineData("99")]
    [InlineData("Party")]
    public void Category_must_be_known(string? category)
    {
        Assert.Same(TicketErrors.InvalidCategory, Ticket.Open(Resident, "x", category, Monday10).Error);
    }

    [Fact]
    public void The_first_team_message_stamps_the_response_and_later_ones_do_not_move_it()
    {
        var ticket = Opened();

        ticket.RegisterMessage(MessageOrigin.Team, Monday10.AddHours(1));
        ticket.RegisterMessage(MessageOrigin.Team, Monday10.AddHours(9));

        Assert.Equal(Monday10.AddHours(1), ticket.FirstResponseAt);
        Assert.Equal(TicketStatus.Answered, ticket.Status);
        Assert.Equal(Monday10.AddHours(9), ticket.LastActivityAt);
    }

    [Fact]
    public void A_message_from_the_person_does_not_count_as_a_response_and_puts_the_request_back_in_the_queue()
    {
        var ticket = Opened();
        ticket.RegisterMessage(MessageOrigin.Team, Monday10.AddHours(1));

        ticket.RegisterMessage(MessageOrigin.Person, Monday10.AddHours(2));

        Assert.Equal(TicketStatus.Open, ticket.Status);
        Assert.Equal(Monday10.AddHours(1), ticket.FirstResponseAt);

        var silent = Opened();
        silent.RegisterMessage(MessageOrigin.Person, Monday10.AddHours(2));
        Assert.Null(silent.FirstResponseAt);
        Assert.Equal(Monday10.AddHours(2), silent.LastActivityAt);
    }

    [Fact]
    public void Resolving_closes_the_request_once()
    {
        var ticket = Opened();

        Assert.Null(ticket.Resolve(Monday10.AddHours(3)));

        Assert.Equal((TicketStatus.Resolved, Monday10.AddHours(3), Monday10.AddHours(3)), (ticket.Status, ticket.ResolvedAt!.Value, ticket.LastActivityAt));
        Assert.Same(TicketErrors.AlreadyResolved, ticket.Resolve(Monday10.AddHours(4)));
        Assert.Equal(Monday10.AddHours(3), ticket.ResolvedAt);
    }

    [Fact]
    public void A_team_message_keeps_a_resolved_request_resolved_and_a_message_from_the_person_reopens_it()
    {
        var ticket = Opened();
        ticket.Resolve(Monday10.AddHours(1));

        ticket.RegisterMessage(MessageOrigin.Team, Monday10.AddHours(2));
        Assert.Equal(TicketStatus.Resolved, ticket.Status);
        Assert.NotNull(ticket.ResolvedAt);

        ticket.RegisterMessage(MessageOrigin.Person, Monday10.AddHours(3));
        Assert.Equal(TicketStatus.Open, ticket.Status);
        Assert.Null(ticket.ResolvedAt);
    }

    [Fact]
    public void Response_state_follows_the_deadline_with_the_limit_included()
    {
        var due = Monday10.AddHours(4);
        var waiting = Opened();
        Assert.Equal(ResponseState.Running, waiting.ResponseStateAt(due));
        Assert.Equal(ResponseState.Overdue, waiting.ResponseStateAt(due.AddTicks(1)));

        var onTime = Opened();
        onTime.RegisterMessage(MessageOrigin.Team, due);
        Assert.Equal(ResponseState.OnTime, onTime.ResponseStateAt(due.AddDays(30)));

        var late = Opened();
        late.RegisterMessage(MessageOrigin.Team, due.AddTicks(1));
        Assert.Equal(ResponseState.Late, late.ResponseStateAt(Monday10));
    }

    [Fact]
    public void Message_keeps_who_wrote_it_and_trims_the_text()
    {
        var (ticket, author) = (Guid.CreateVersion7(), Guid.CreateVersion7());

        var message = TicketMessage.Create(ticket, author, fromTeam: true, "  Vamos olhar hoje. ", Monday10).Value!;

        Assert.Equal((ticket, author, MessageOrigin.Team, "Vamos olhar hoje.", Monday10), (message.TicketId, message.AuthorUserId, message.Origin, message.Body, message.At));
        Assert.NotEqual(Guid.Empty, message.Id);
        Assert.Equal(MessageOrigin.Person, TicketMessage.Create(ticket, author, fromTeam: false, "x", Monday10).Value!.Origin);
    }

    [Fact]
    public void A_message_of_the_team_keeps_the_name_and_the_role_of_its_author_and_one_of_the_person_keeps_neither()
    {
        var (ticket, author) = (Guid.CreateVersion7(), Guid.CreateVersion7());

        var answer = TicketMessage.Create(ticket, author, fromTeam: true, "Feito.", Monday10, "  Paula Teixeira ", "Manager").Value!;
        var unnamed = TicketMessage.Create(ticket, author, fromTeam: true, "Feito.", Monday10, " ", null).Value!;
        var long_ = TicketMessage.Create(ticket, author, fromTeam: true, "Feito.", Monday10, new string('a', TicketMessage.AuthorNameMaxLength + 5), new string('b', TicketMessage.AuthorRoleMaxLength + 5)).Value!;
        var own = TicketMessage.Create(ticket, author, fromTeam: false, "Oi.", Monday10, "Bruno Reis", "Resident").Value!;

        Assert.Equal(("Paula Teixeira", "Manager"), (answer.AuthorName, answer.AuthorRole));
        Assert.Equal((null, null), (unnamed.AuthorName, unnamed.AuthorRole));
        Assert.Equal((TicketMessage.AuthorNameMaxLength, TicketMessage.AuthorRoleMaxLength), (long_.AuthorName!.Length, long_.AuthorRole!.Length));
        Assert.Equal((null, null), (own.AuthorName, own.AuthorRole));
    }

    [Fact]
    public void What_the_assistant_says_has_no_author_and_needs_text_within_the_limit()
    {
        var ticket = Guid.CreateVersion7();

        var said = TicketMessage.FromAssistant(ticket, " Abri o chamado 1042. ", Monday10).Value!;

        Assert.Equal((ticket, Guid.Empty, MessageOrigin.Assistant, "Abri o chamado 1042.", Monday10), (said.TicketId, said.AuthorUserId, said.Origin, said.Body, said.At));
        Assert.Equal((null, null), (said.AuthorName, said.AuthorRole));
        Assert.Same(TicketErrors.BodyRequired, TicketMessage.FromAssistant(ticket, " ", Monday10).Error);
        Assert.Same(TicketErrors.BodyTooLong, TicketMessage.FromAssistant(ticket, new string('a', TicketMessage.BodyMaxLength + 1), Monday10).Error);
    }

    [Fact]
    public void What_the_assistant_says_neither_answers_the_request_nor_changes_where_it_stands()
    {
        var waiting = Opened();
        var answered = Opened(); answered.RegisterMessage(MessageOrigin.Team, Monday10.AddHours(1));
        var resolved = Opened(); resolved.Resolve(Monday10.AddHours(1));

        foreach (var ticket in new[] { waiting, answered, resolved }) ticket.RegisterMessage(MessageOrigin.Assistant, Monday10.AddHours(2));

        Assert.Equal((TicketStatus.Open, null, ResponseState.Overdue), (waiting.Status, waiting.FirstResponseAt, waiting.ResponseStateAt(Monday10.AddDays(30))));
        Assert.Equal(Monday10, waiting.LastActivityAt);
        Assert.Equal((TicketStatus.Answered, Monday10.AddHours(1)), (answered.Status, answered.FirstResponseAt!.Value));
        Assert.Equal((TicketStatus.Resolved, Monday10.AddHours(1), Monday10.AddHours(1)), (resolved.Status, resolved.ResolvedAt!.Value, resolved.LastActivityAt));
    }

    [Fact]
    public void Message_needs_text_within_the_limit()
    {
        var id = Guid.CreateVersion7();

        Assert.Same(TicketErrors.BodyRequired, TicketMessage.Create(id, id, false, null, Monday10).Error);
        Assert.Same(TicketErrors.BodyRequired, TicketMessage.Create(id, id, false, " \n ", Monday10).Error);
        Assert.True(TicketMessage.Create(id, id, false, new string('a', TicketMessage.BodyMaxLength), Monday10).IsSuccess);
        Assert.Same(TicketErrors.BodyTooLong, TicketMessage.Create(id, id, false, new string('a', TicketMessage.BodyMaxLength + 1), Monday10).Error);
    }

    [Fact]
    public void Summary_counts_each_state_and_judges_overdue_requests_before_they_are_answered()
    {
        var onTimeA = Opened(); onTimeA.RegisterMessage(MessageOrigin.Team, Monday10.AddHours(1));
        var onTimeB = Opened(); onTimeB.RegisterMessage(MessageOrigin.Team, Monday10.AddHours(2));
        var late = Opened(); late.RegisterMessage(MessageOrigin.Team, Monday10.AddHours(5));
        var waiting = Opened();
        var fresh = Ticket.Open(Resident, "Novo", "Other", Monday10.AddHours(5)).Value!;

        var summary = ResponseSummary.Of([onTimeA, onTimeB, late, waiting, fresh], Monday10.AddHours(6));

        Assert.Equal(new ResponseSummary(Opened: 5, OnTime: 2, Late: 1, Running: 1, Overdue: 1), summary);
        Assert.Equal(50, summary.OnTimePercent);
    }

    [Fact]
    public void Percent_is_absent_until_a_request_is_judged_and_rounds_down()
    {
        Assert.Null(ResponseSummary.Of([], Monday10).OnTimePercent);
        Assert.Null(ResponseSummary.Of([Opened()], Monday10).OnTimePercent);
        Assert.Equal(100, new ResponseSummary(1, 1, 0, 0, 0).OnTimePercent);
        Assert.Equal(0, new ResponseSummary(1, 0, 0, 0, 1).OnTimePercent);
        Assert.Equal(66, new ResponseSummary(3, 2, 1, 0, 0).OnTimePercent);
        Assert.Equal(99, new ResponseSummary(200, 199, 0, 0, 1).OnTimePercent);
    }
}
