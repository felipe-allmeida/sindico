using Sindico.Building;
using Sindico.Building.Domain;

namespace Sindico.UnitTests.Building;

public class ObligationTests
{
    private static readonly DateOnly Today = new(2026, 12, 7);
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private const string Company = " Elevadores Modelo ";

    private static Obligation New(DateOnly due, int recurrence = 12) =>
        Obligation.Create(" Laudo do elevador ", "Inspection", due, recurrence, " Empresa credenciada. ", Staff, Now).Value!;

    [Fact]
    public void A_new_obligation_keeps_what_is_due_and_how_often()
    {
        var o = New(Today.AddDays(40));

        Assert.Equal(("Laudo do elevador", ObligationCategory.Inspection, Today.AddDays(40), 12, "Empresa credenciada."),
            (o.Title, o.Category, o.DueDate, o.RecurrenceMonths, o.Notes));
        Assert.Equal((Staff, Now, false), (o.CreatedByUserId, o.CreatedAt, o.IsClosed));
        Assert.Null(o.LastDoneOn);
        Assert.Equal([0, 1, 2, 3, 6, 12, 24, 36, 60], Obligation.Recurrences);
    }

    [Fact]
    public void Invalid_obligations_are_refused_with_the_reason()
    {
        static Sindico.Common.Results.Error? Of(string? title, string? category, DateOnly? due, int recurrence = 0, string? notes = null) =>
            Obligation.Create(title, category, due, recurrence, notes, Staff, Now).Error;

        Assert.Equal(BuildingErrors.TitleRequired, Of(" ", "Other", Today));
        Assert.Equal(BuildingErrors.TitleRequired, Of(null, "Other", Today));
        Assert.Equal(BuildingErrors.TitleTooLong, Of(new string('x', 121), "Other", Today));
        Assert.Null(Of(new string('x', 120), "Other", Today));
        Assert.Equal(BuildingErrors.InvalidCategory, Of("x", "Party", Today));
        Assert.Equal(BuildingErrors.InvalidCategory, Of("x", "other", Today));
        Assert.Equal(BuildingErrors.InvalidCategory, Of("x", "3", Today));
        Assert.Equal(BuildingErrors.InvalidCategory, Of("x", null, Today));
        Assert.Equal(ObligationErrors.InvalidDate, Of("x", "Other", null));
        Assert.Equal(ObligationErrors.InvalidDate, Of("x", "Other", new DateOnly(1999, 12, 31)));
        Assert.Equal(ObligationErrors.InvalidDate, Of("x", "Other", new DateOnly(2101, 1, 1)));
        Assert.Null(Of("x", "Other", Obligation.EarliestDate));
        Assert.Null(Of("x", "Other", Obligation.LatestDate));
        Assert.Equal(ObligationErrors.InvalidRecurrence, Of("x", "Other", Today, 5));
        Assert.Equal(ObligationErrors.InvalidRecurrence, Of("x", "Other", Today, -1));
        Assert.Equal(ObligationErrors.NotesTooLong, Of("x", "Other", Today, 0, new string('x', 1001)));
        Assert.Null(Of("x", "Other", Today, 0, new string('x', 1000)));
    }

    [Theory]
    [InlineData(-1, ObligationState.Overdue)]
    [InlineData(0, ObligationState.DueSoon)]
    [InlineData(30, ObligationState.DueSoon)]
    [InlineData(31, ObligationState.Ok)]
    public void The_state_follows_the_days_to_the_due_date(int daysAhead, ObligationState expected)
    {
        Assert.Equal(expected, New(Today.AddDays(daysAhead)).StateAt(Today));
        Assert.Equal(30, Obligation.DefaultLeadDays);
    }

    [Theory]
    [InlineData(61, ObligationState.Ok)]
    [InlineData(60, ObligationState.DueSoon)]
    [InlineData(0, ObligationState.DueSoon)]
    [InlineData(-1, ObligationState.Overdue)]
    public void The_state_follows_the_lead_days(int daysAhead, ObligationState expected)
    {
        var o = Obligation.Create("APPCI", "License", Today.AddDays(daysAhead), 60, null, Staff, Now, leadDays: 60).Value!;

        Assert.Equal(60, o.LeadDays);
        Assert.Equal(expected, o.StateAt(Today));
    }

    [Fact]
    public void Lead_days_outside_0_to_180_are_refused()
    {
        static Sindico.Common.Results.Error? Of(int lead) => Obligation.Create("x", "Other", Today, 12, null, Staff, Now, lead).Error;

        Assert.Equal(ObligationErrors.InvalidLeadDays, Of(-1));
        Assert.Equal(ObligationErrors.InvalidLeadDays, Of(181));
        Assert.Null(Of(0));
        Assert.Null(Of(180));
        Assert.Equal(30, New(Today).LeadDays);
        Assert.Equal(180, Obligation.MaxLeadDays);
    }

    [Fact]
    public void A_pending_obligation_has_no_due_date_and_is_pending()
    {
        var o = Obligation.Pending("Alvará dos bombeiros", ObligationCategory.License, 60, 60, "fire-permit", Staff, Now);

        Assert.Equal(("Alvará dos bombeiros", ObligationCategory.License, 60, 60, "fire-permit", ""),
            (o.Title, o.Category, o.RecurrenceMonths, o.LeadDays, o.CatalogKey, o.Notes));
        Assert.Equal((Staff, Now, (DateOnly?)null), (o.CreatedByUserId, o.CreatedAt, o.DueDate));
        Assert.Equal(ObligationState.Pending, o.StateAt(Today));
        Assert.Null(New(Today).CatalogKey);
    }

    [Fact]
    public void Completing_a_pending_obligation_dates_the_next_one()
    {
        var o = Obligation.Pending("Seguro", ObligationCategory.Insurance, 12, 30, "building-insurance", Staff, Now);
        var doneOn = Today.AddDays(-400);

        var done = o.Complete(doneOn, Company, null, null, Staff, Today, Now).Value!;

        Assert.Equal((DateOnly?)doneOn.AddMonths(12), o.DueDate);
        Assert.Equal(ObligationState.Overdue, o.StateAt(Today));
        Assert.Null(done.DueDate);
        Assert.Null(done.OnTime);
    }

    [Fact]
    public void Completing_a_pending_one_time_obligation_closes_it()
    {
        var o = Obligation.Pending("CNPJ", ObligationCategory.Other, 0, 30, "setup-cnpj", Staff, Now);

        Assert.True(o.Complete(Today, Company, null, null, Staff, Today, Now).IsSuccess);

        Assert.Equal((true, (DateOnly?)null, ObligationState.Closed), (o.IsClosed, o.DueDate, o.StateAt(Today)));
    }

    [Fact]
    public void The_due_date_is_set_only_while_pending()
    {
        var o = Obligation.Pending("Seguro", ObligationCategory.Insurance, 12, 30, "building-insurance", Staff, Now);

        Assert.Equal(ObligationErrors.InvalidDate, o.SetDueDate(null));
        Assert.Equal(ObligationErrors.InvalidDate, o.SetDueDate(Obligation.EarliestDate.AddDays(-1)));
        Assert.Equal(ObligationErrors.InvalidDate, o.SetDueDate(Obligation.LatestDate.AddDays(1)));
        Assert.Null(o.DueDate);
        Assert.Null(o.SetDueDate(Today.AddDays(10)));
        Assert.Equal((DateOnly?)Today.AddDays(10), o.DueDate);
        Assert.Equal(ObligationErrors.ObligationNotPending, o.SetDueDate(Today.AddDays(20)));
        Assert.Equal((DateOnly?)Today.AddDays(10), o.DueDate);

        Assert.Null(Obligation.Pending("x", ObligationCategory.Other, 12, 30, "water-tank", Staff, Now).SetDueDate(Obligation.LatestDate));
        Assert.Null(Obligation.Pending("x", ObligationCategory.Other, 12, 30, "water-tank", Staff, Now).SetDueDate(Obligation.EarliestDate));

        var closed = Obligation.Pending("x", ObligationCategory.Other, 12, 30, "general-assembly", Staff, Now);
        closed.Cancel("x", Now);
        Assert.Equal(ObligationErrors.ObligationClosed, closed.SetDueDate(Today));
    }

    [Fact]
    public void A_completion_on_time_is_measured_only_against_a_due_date()
    {
        Assert.True(New(Today).Complete(Today, Company, null, null, Staff, Today, Now).Value!.OnTime);
        Assert.False(New(Today.AddDays(-1)).Complete(Today, Company, null, null, Staff, Today, Now).Value!.OnTime);
        Assert.Null(Obligation.Pending("x", ObligationCategory.Other, 12, 30, "general-assembly", Staff, Now)
            .Complete(Today, Company, null, null, Staff, Today, Now).Value!.OnTime);
    }

    [Fact]
    public void Doing_a_repeating_obligation_sets_the_next_due_date_from_the_day_it_was_done()
    {
        var o = New(Today.AddDays(-10));
        var document = Guid.CreateVersion7();
        var doneOn = Today.AddDays(-2);

        var done = o.Complete(doneOn, Company, " Laudo sem ressalvas. ", document, Staff, Today, Now).Value!;

        Assert.Equal((o.Id, doneOn, (DateOnly?)Today.AddDays(-10), "Laudo sem ressalvas.", (Guid?)document, Staff, Now),
            (done.ObligationId, done.DoneOn, done.DueDate, done.Note, done.DocumentId, done.RecordedByUserId, done.RecordedAt));
        Assert.Equal("Elevadores Modelo", done.Company);
        Assert.False(done.OnTime);
        Assert.Equal(((DateOnly?)doneOn.AddMonths(12), (DateOnly?)doneOn, false), (o.DueDate, o.LastDoneOn, o.IsClosed));
        Assert.Equal(ObligationState.Ok, o.StateAt(Today));
    }

    [Fact]
    public void Doing_it_on_the_due_date_or_before_is_on_time()
    {
        Assert.True(New(Today).Complete(Today, Company, null, null, Staff, Today, Now).Value!.OnTime);
        Assert.True(New(Today.AddDays(5)).Complete(Today, Company, null, null, Staff, Today, Now).Value!.OnTime);
        Assert.False(New(Today.AddDays(-1)).Complete(Today, Company, null, null, Staff, Today, Now).Value!.OnTime);
    }

    [Fact]
    public void Doing_an_obligation_that_happens_once_closes_it()
    {
        var o = New(Today.AddDays(3), recurrence: 0);

        Assert.True(o.Complete(Today, Company, null, null, Staff, Today, Now).IsSuccess);

        Assert.Equal((true, (DateTimeOffset?)Now, (DateOnly?)Today.AddDays(3), ObligationState.Closed), (o.IsClosed, o.ClosedAt, o.DueDate, o.StateAt(Today)));
        Assert.Null(o.CancelReason);
        Assert.Equal(ObligationErrors.ObligationClosed, o.Complete(Today, Company, null, null, Staff, Today, Now).Error);
        Assert.Equal(ObligationErrors.ObligationClosed, o.Cancel("x", Now));
    }

    [Fact]
    public void A_completion_needs_a_past_or_present_date_and_a_note_within_the_limit()
    {
        var o = New(Today);

        Assert.Equal(ObligationErrors.InvalidDate, o.Complete(null, Company, null, null, Staff, Today, Now).Error);
        Assert.Equal(ObligationErrors.InvalidDate, o.Complete(new DateOnly(1999, 1, 1), Company, null, null, Staff, Today, Now).Error);
        Assert.Equal(ObligationErrors.DateInFuture, o.Complete(Today.AddDays(1), Company, null, null, Staff, Today, Now).Error);
        Assert.Equal(ObligationErrors.NotesTooLong, o.Complete(Today, Company, new string('x', 501), null, Staff, Today, Now).Error);
        Assert.Equal(((DateOnly?)Today, (DateOnly?)null), (o.DueDate, o.LastDoneOn));
        Assert.True(o.Complete(Today, Company, new string('x', 500), null, Staff, Today, Now).IsSuccess);
    }

    [Fact]
    public void A_dated_obligation_is_done_only_with_who_did_the_service()
    {
        var o = New(Today);

        Assert.Equal(ObligationErrors.CompanyRequired, o.Complete(Today, null, null, null, Staff, Today, Now).Error);
        Assert.Equal(ObligationErrors.CompanyRequired, o.Complete(Today, "  ", null, null, Staff, Today, Now).Error);
        Assert.Equal(ObligationErrors.CompanyTooLong, o.Complete(Today, new string('x', 121), null, null, Staff, Today, Now).Error);
        Assert.Equal(((DateOnly?)Today, (DateOnly?)null), (o.DueDate, o.LastDoneOn));
        Assert.Equal(new string('x', 120), o.Complete(Today, new string('x', 120), null, null, Staff, Today, Now).Value!.Company);
        Assert.Equal(120, Obligation.CompanyMaxLength);
    }

    [Fact]
    public void A_pending_obligation_takes_the_last_time_without_the_company()
    {
        static Obligation Pending() => Obligation.Pending("Seguro", ObligationCategory.Insurance, 12, 30, "building-insurance", Staff, Now);

        Assert.Null(Pending().Complete(Today, " ", null, null, Staff, Today, Now).Value!.Company);
        Assert.Equal("Seguradora Modelo", Pending().Complete(Today, " Seguradora Modelo ", null, null, Staff, Today, Now).Value!.Company);
        Assert.Equal(ObligationErrors.CompanyTooLong, Pending().Complete(Today, new string('x', 121), null, null, Staff, Today, Now).Error);
    }

    [Fact]
    public void A_record_without_proof_stands()
    {
        var o = New(Today);

        var done = o.Complete(Today, Company, null, null, Staff, Today, Now);

        Assert.True(done.IsSuccess);
        Assert.Null(done.Value!.DocumentId);
        Assert.Equal((DateOnly?)Today, o.LastDoneOn);
    }

    [Fact]
    public void Correcting_changes_what_was_written_about_the_obligation()
    {
        var o = New(Today.AddDays(20));

        var error = o.Correct(" Laudo dos elevadores ", "Maintenance", Today.AddDays(45), 6, " Dois elevadores. ", 15);

        Assert.Null(error);
        Assert.Equal(("Laudo dos elevadores", ObligationCategory.Maintenance, Today.AddDays(45), 6, "Dois elevadores.", 15),
            (o.Title, o.Category, o.DueDate, o.RecurrenceMonths, o.Notes, o.LeadDays));
        Assert.Equal((Now, Staff, false), (o.CreatedAt, o.CreatedByUserId, o.IsClosed));
    }

    [Fact]
    public void A_correction_is_checked_as_a_new_obligation_is_and_a_refused_one_changes_nothing()
    {
        var o = New(Today.AddDays(20));
        var due = Today.AddDays(45);

        Assert.Equal(BuildingErrors.TitleRequired, o.Correct("  ", "Inspection", due, 12, null, 30));
        Assert.Equal(BuildingErrors.TitleTooLong, o.Correct(new string('x', Obligation.TitleMaxLength + 1), "Inspection", due, 12, null, 30));
        Assert.Equal(BuildingErrors.InvalidCategory, o.Correct("x", "Taxes", due, 12, null, 30));
        Assert.Equal(BuildingErrors.InvalidCategory, o.Correct("x", "2", due, 12, null, 30));
        Assert.Equal(ObligationErrors.InvalidDate, o.Correct("x", "Inspection", null, 12, null, 30));
        Assert.Equal(ObligationErrors.InvalidDate, o.Correct("x", "Inspection", Obligation.LatestDate.AddDays(1), 12, null, 30));
        Assert.Equal(ObligationErrors.InvalidRecurrence, o.Correct("x", "Inspection", due, 5, null, 30));
        Assert.Equal(ObligationErrors.NotesTooLong, o.Correct("x", "Inspection", due, 12, new string('x', Obligation.NotesMaxLength + 1), 30));
        Assert.Equal(ObligationErrors.InvalidLeadDays, o.Correct("x", "Inspection", due, 12, null, Obligation.MaxLeadDays + 1));
        Assert.Equal(("Laudo do elevador", ObligationCategory.Inspection, Today.AddDays(20), 12, "Empresa credenciada.", Obligation.DefaultLeadDays),
            (o.Title, o.Category, o.DueDate, o.RecurrenceMonths, o.Notes, o.LeadDays));
    }

    [Fact]
    public void A_closed_obligation_and_one_with_no_due_date_are_not_corrected()
    {
        var done = New(Today.AddDays(20), recurrence: 0);
        done.Complete(Today, Company, null, null, Staff, Today, Now);
        var cancelled = New(Today.AddDays(20));
        cancelled.Cancel("Elevador desativado.", Now);
        var pending = Obligation.Pending("Limpeza da caixa de gordura", ObligationCategory.Maintenance, 6, 15, "grease-trap", Staff, Now);

        Assert.Equal(ObligationErrors.ObligationClosed, done.Correct("x", "Inspection", Today.AddDays(45), 12, null, 30));
        Assert.Equal(ObligationErrors.ObligationClosed, cancelled.Correct("x", "Inspection", Today.AddDays(45), 12, null, 30));
        Assert.Equal(ObligationErrors.ObligationNotDated, pending.Correct("x", "Inspection", Today.AddDays(45), 12, null, 30));
        Assert.Equal((null, "Limpeza da caixa de gordura"), (pending.DueDate, pending.Title));
    }

    [Fact]
    public void Correcting_the_due_date_leaves_what_was_recorded_as_it_was_recorded()
    {
        var o = New(Today.AddDays(-10));
        var late = o.Complete(Today.AddDays(-2), Company, "Sem ressalvas.", null, Staff, Today, Now).Value!;
        var onTime = o.Complete(Today, Company, null, null, Staff, Today, Now).Value!;

        Assert.Null(o.Correct("Laudo do elevador", "Inspection", Today.AddDays(5), 12, null, 30));

        Assert.Equal((Today.AddDays(-2), Today.AddDays(-10), false, "Sem ressalvas."), (late.DoneOn, late.DueDate, late.OnTime, late.Note));
        Assert.Equal((Today, Today.AddDays(-2).AddMonths(12), true), (onTime.DoneOn, onTime.DueDate, onTime.OnTime));
        Assert.Equal((Today, Today.AddDays(5), ObligationState.DueSoon), (o.LastDoneOn, o.DueDate, o.StateAt(Today)));
    }

    [Fact]
    public void A_record_takes_a_proof_only_while_it_has_none()
    {
        var (first, second, third) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        var o = New(Today.AddDays(20));
        var bare = o.Complete(Today, Company, "Sem ressalvas.", null, Staff, Today, Now).Value!;

        Assert.Null(bare.AttachProof(first, proofRemoved: false));
        Assert.Equal(ObligationErrors.CompletionHasProof, bare.AttachProof(second, proofRemoved: false));
        Assert.Equal(first, bare.DocumentId);
        Assert.Null(bare.AttachProof(third, proofRemoved: true));
        Assert.Equal((third, Today, "Elevadores Modelo", "Sem ressalvas.", Staff), (bare.DocumentId, bare.DoneOn, bare.Company, bare.Note, bare.RecordedByUserId));
    }

    [Fact]
    public void Cancelling_needs_a_reason_and_closes_the_obligation()
    {
        var o = New(Today.AddDays(-5));

        Assert.Equal(ObligationErrors.ReasonRequired, o.Cancel(" ", Now));
        Assert.Equal(ObligationErrors.ReasonRequired, o.Cancel(null, Now));
        Assert.Equal(ObligationErrors.ReasonTooLong, o.Cancel(new string('x', 501), Now));
        Assert.False(o.IsClosed);
        Assert.Null(o.Cancel(" Elevador desativado. ", Now));
        Assert.Equal((true, "Elevador desativado.", ObligationState.Closed), (o.IsClosed, o.CancelReason, o.StateAt(Today)));
        Assert.Equal(ObligationErrors.ObligationClosed, o.Cancel("De novo", Now.AddDays(1)));
        Assert.Equal(Now, o.ClosedAt);
    }

    [Fact]
    public void The_summary_counts_what_is_open_overdue_and_due_soon()
    {
        var closed = New(Today.AddDays(-50));
        closed.Cancel("x", Now);

        var summary = ObligationSummary.Of([New(Today.AddDays(-1)), New(Today.AddDays(-90)), New(Today.AddDays(10)), New(Today.AddDays(200)), closed], Today);

        Assert.Equal(new ObligationSummary(4, 2, 1, 0), summary);
        Assert.Equal(new ObligationSummary(0, 0, 0, 0), ObligationSummary.Of([], Today));
    }

    [Fact]
    public void The_summary_counts_pending_apart()
    {
        var pending = Obligation.Pending("x", ObligationCategory.Other, 12, 30, "general-assembly", Staff, Now);

        var summary = ObligationSummary.Of([pending, New(Today.AddDays(-1)), New(Today.AddDays(10))], Today);

        Assert.Equal(new ObligationSummary(3, 1, 1, 1), summary);
    }
}

public class NoticeAndDocumentTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private static readonly byte[] Pdf = "%PDF-1.7\n1 0"u8.ToArray();

    [Fact]
    public void A_notice_is_published_with_title_and_body_and_withdrawn_once()
    {
        var n = Notice.Publish(" Falta de água ", " Quinta, das 9h às 12h. ", Staff, Now).Value!;

        Assert.Equal(("Falta de água", "Quinta, das 9h às 12h.", Staff, Now), (n.Title, n.Body, n.PublishedByUserId, n.PublishedAt));
        Assert.Null(n.WithdrawnAt);
        Assert.Null(n.Withdraw(Now.AddDays(1)));
        Assert.Equal(NoticeErrors.NoticeWithdrawn, n.Withdraw(Now.AddDays(2)));
        Assert.Equal(Now.AddDays(1), n.WithdrawnAt);
    }

    [Fact]
    public void An_invalid_notice_is_refused_with_the_reason()
    {
        Assert.Equal(BuildingErrors.TitleRequired, Notice.Publish(" ", "x", Staff, Now).Error);
        Assert.Equal(BuildingErrors.TitleTooLong, Notice.Publish(new string('x', 121), "x", Staff, Now).Error);
        Assert.Equal(NoticeErrors.BodyRequired, Notice.Publish("x", " \n ", Staff, Now).Error);
        Assert.Equal(NoticeErrors.BodyRequired, Notice.Publish("x", null, Staff, Now).Error);
        Assert.Equal(NoticeErrors.BodyTooLong, Notice.Publish("x", new string('x', 4001), Staff, Now).Error);
        Assert.True(Notice.Publish(new string('x', 120), new string('x', 4000), Staff, Now).IsSuccess);
    }

    [Fact]
    public void A_document_keeps_its_title_category_and_what_the_file_is()
    {
        var d = Document.Create(" Ata da assembleia de março ", "Minutes", @"C:\atas\ata.pdf", Pdf, 2048, Staff, Now).Value!;

        Assert.Equal(("Ata da assembleia de março", DocumentCategory.Minutes, "ata.pdf", "application/pdf", 2048L),
            (d.Title, d.Category, d.FileName, d.ContentType, d.Size));
        Assert.Equal((Staff, Now, false), (d.UploadedByUserId, d.UploadedAt, d.IsRemoved));
    }

    [Fact]
    public void An_invalid_document_is_refused_with_the_reason()
    {
        static Sindico.Common.Results.Error? Of(string? title, string? category, byte[] header, long size) =>
            Document.Create(title, category, "a.pdf", header, size, Staff, Now).Error;

        Assert.Equal(BuildingErrors.TitleRequired, Of(" ", "Minutes", Pdf, 10));
        Assert.Equal(BuildingErrors.TitleTooLong, Of(new string('x', 121), "Minutes", Pdf, 10));
        Assert.Null(Of(new string('x', 120), "Minutes", Pdf, 10));
        Assert.Equal(BuildingErrors.InvalidCategory, Of("x", "Party", Pdf, 10));
        Assert.Equal(BuildingErrors.InvalidCategory, Of("x", "minutes", Pdf, 10));
        Assert.Equal(BuildingErrors.InvalidCategory, Of("x", "2", Pdf, 10));
        Assert.Equal(BuildingErrors.FileRequired, Of("x", "Minutes", Pdf, 0));
        Assert.Equal(DocumentErrors.DocumentTooLarge, Of("x", "Minutes", Pdf, Document.MaxSize + 1));
        Assert.Null(Of("x", "Minutes", Pdf, 10 * 1024 * 1024));
        Assert.Equal(BuildingErrors.FileTypeNotAllowed, Of("x", "Minutes", "<html>"u8.ToArray(), 10));
    }

    [Fact]
    public void A_document_is_removed_once()
    {
        var d = Document.Create("x", "Other", "a.pdf", Pdf, 10, Staff, Now).Value!;

        Assert.Null(d.Remove(Now.AddDays(1)));
        Assert.Equal(DocumentErrors.DocumentRemoved, d.Remove(Now.AddDays(2)));
        Assert.Equal((true, (DateTimeOffset?)Now.AddDays(1)), (d.IsRemoved, d.RemovedAt));
    }

    [Fact]
    public void A_document_used_in_answers_waits_for_its_reading_once()
    {
        var d = Document.Create("x", "Rules", "a.pdf", Pdf, 10, Staff, Now).Value!;

        Assert.Equal(DocumentReading.NotRead, d.Reading);
        Assert.True(d.Answer(true));
        Assert.Equal((true, DocumentReading.Waiting), (d.UseInAnswers, d.Reading));

        d.FinishReading();
        Assert.False(d.Answer(false));
        Assert.False(d.Answer(true));
        Assert.Equal((true, DocumentReading.Ready), (d.UseInAnswers, d.Reading));

        d.FailReading();
        Assert.False(d.Answer(false));
        Assert.Equal((false, DocumentReading.Failed), (d.UseInAnswers, d.Reading));
    }
}
