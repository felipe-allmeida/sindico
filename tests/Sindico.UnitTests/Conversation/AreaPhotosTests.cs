using Sindico.Common.Conversation;
using Sindico.Common.Knowledge;
using Sindico.Conversation.Domain;

namespace Sindico.UnitTests.Conversation;

public class AreaPhotosTests
{
    private static AreaLine Area(string name, int photos) =>
        new(Guid.CreateVersion7(), name, "", null, true, "", [.. Enumerable.Range(1, photos).Select(i => new ChatFile($"{name}/{i}", $"{name} {i}.jpg", "image/jpeg"))]);

    private static readonly AreaLine[] Areas =
    [
        Area("Bar 1 (próximo à porta)", 1), Area("Bar 2", 1), Area("Coliving", 4), Area("Gourmet", 0),
        Area("Parrilla 1 (com parrilla)", 2), Area("Parrilla 2 (com churrasqueira para espeto)", 2), Area("Parrilla 3", 3),
    ];

    private static string[] Names(string question, string? answer = null) => [.. AreaPhotos.Pick(question, answer, Areas).Select(p => p.File!.Name)];

    [Theory]
    [InlineData("me manda uma foto do salão", true)]
    [InlineData("Tem FOTOS?", true)]
    [InlineData("quero ver imagens", true)]
    [InlineData("tem imagem?", true)]
    [InlineData("quanto custa o fotolivro", false)]
    [InlineData("que horas fecha", false)]
    public void Asking_for_photos_is_told_by_the_word(string question, bool asked) => Assert.Equal(asked, AreaPhotos.Asked(question));

    [Fact]
    public void A_question_that_names_one_area_gets_at_most_three_of_its_photos_with_its_name()
    {
        var photos = AreaPhotos.Pick("Quanto custa reservar o COLIVING?", "R$ 350,00.", Areas);

        Assert.Equal(["Coliving 1.jpg", "Coliving 2.jpg", "Coliving 3.jpg"], photos.Select(p => p.File!.Name));
        Assert.All(photos, p => Assert.Equal("Coliving", p.Text));
    }

    [Fact]
    public void The_name_is_matched_without_accents_and_without_what_is_in_parentheses() =>
        Assert.Equal(["Bar 1 (próximo à porta) 1.jpg"], Names("como é o bar 1?"));

    [Fact]
    public void A_question_about_several_areas_or_none_gets_no_photo_unless_photos_were_asked()
    {
        Assert.Empty(Names("qual a diferença do bar 1 pro bar 2?"));
        Assert.Empty(Names("quais áreas posso reservar?", "Bar 1, Bar 2, Coliving."));
        Assert.Empty(Names("tem barbearia?"));
        Assert.Equal(["Bar 1 (próximo à porta) 1.jpg", "Bar 2 1.jpg"], Names("foto do bar 1 e do bar 2"));
    }

    [Fact]
    public void An_area_without_photos_gets_none() => Assert.Empty(Names("tem foto do gourmet?"));

    [Fact]
    public void Who_asks_for_photos_without_naming_the_area_gets_the_ones_the_answer_names()
    {
        Assert.Equal(["Bar 2 1.jpg"], Names("tem foto?", "O Bar 2 fica no térreo."));
        Assert.Empty(Names("tem foto?"));
    }

    [Fact]
    public void Who_asks_for_photos_of_a_kind_of_area_gets_every_one_of_the_kind_up_to_six()
    {
        var names = Names("manda fotos da parrilla");

        Assert.Equal(6, AreaPhotos.PerAnswer);
        Assert.Equal(["Parrilla 1 (com parrilla) 1.jpg", "Parrilla 1 (com parrilla) 2.jpg", "Parrilla 2 (com churrasqueira para espeto) 1.jpg",
            "Parrilla 2 (com churrasqueira para espeto) 2.jpg", "Parrilla 3 1.jpg", "Parrilla 3 2.jpg"], names);
    }
}
