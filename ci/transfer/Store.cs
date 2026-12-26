using Npgsql;

record Snapshot(int Schema,int Game,int Sequence,int Position);
sealed class Store : IDisposable
{
    readonly NpgsqlConnection connection;
    readonly int game;
    public Store(string database,int id)
    {
        game=id;
        var options=new NpgsqlConnectionStringBuilder {
            Host="db",Database=database,Username=$"player{id}",
            Password=Environment.GetEnvironmentVariable($"GAME{id}") ?? throw new Exception("Missing fixture credential"),
            // Synthetic, isolated bridge only. No Kerberos infrastructure in this fixture.
            Pooling=false,Timeout=5,CommandTimeout=5,SslMode=SslMode.Disable,
            GssEncryptionMode=GssEncryptionMode.Disable
        };
        connection=new NpgsqlConnection(options.ConnectionString);
        try {connection.Open();} catch {connection.Dispose(); throw;}
    }
    public void Dispose()=>connection.Dispose();
    public void Import(Snapshot row)
    {
        if(row.Game!=game || row.Schema!=1 || Math.Abs((long)row.Position)>row.Sequence)
            throw new InvalidDataException("Invalid snapshot");
        using var cmd=new NpgsqlCommand("insert into state values (1,@game,@seq,@pos)",connection);
        cmd.Parameters.AddWithValue("game",game);
        cmd.Parameters.AddWithValue("seq",row.Sequence);
        cmd.Parameters.AddWithValue("pos",row.Position);
        cmd.ExecuteNonQuery();
    }
    public Snapshot Read()
    {
        using var cmd=new NpgsqlCommand("select schema_id,game,seq,pos from state",connection);
        using var r=cmd.ExecuteReader();
        if(!r.Read() || r.GetInt32(1)!=game || r.GetInt32(0)!=1)throw new InvalidDataException("Wrong DB");
        return new Snapshot(1,game,r.GetInt32(2),r.GetInt32(3));
    }
    public Snapshot Move(int seq,int delta)
    {
        using var cmd=new NpgsqlCommand("update state set seq=@seq,pos=pos+@delta where game=@game and seq=@seq-1",connection);
        cmd.Parameters.AddWithValue("seq",seq);
        cmd.Parameters.AddWithValue("delta",delta);
        cmd.Parameters.AddWithValue("game",game);
        cmd.ExecuteNonQuery();
        return Read();
    }
}
