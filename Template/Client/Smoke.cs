using Godot;
public partial class Smoke : Node2D
{
    public override void _Ready()
    {
        var label = new Label { Text = "__ID__" };
        AddChild(label);
        var before = Position;
        Position += Vector2.Right * Rules.Step(1);
        string file = "user://__ID__.json";
        using (var output = FileAccess.Open(file, FileAccess.ModeFlags.Write))
            output.StoreString("{\"step\":1}");
        bool ok = FileAccess.GetFileAsString(file) == "{\"step\":1}"
            && label.IsInsideTree() && Position.X == before.X + 1
            && Rules.Step(99) == 1 && Rules.Step(-99) == -1 && Rules.Step(0) == 0
            && Rules.Handshake(1) && !Rules.Handshake(2);
        GD.Print($"__ID__ {(ok ? "PASS" : "FAIL")} .NET {System.Environment.Version}");
        GetTree().Quit(ok ? 0 : 1);
    }
}
