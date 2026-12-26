using Npgsql;
using System.Security.Cryptography;
using System.Text.Json;

if(args.Length==3 && args[0]=="serve"){
    await Server.Run(args[1],int.Parse(args[2]));return;
}
if(args.Length!=1 || args[0] is not ("validate" or "import" or "restart" or "restore"))throw new ArgumentException();
void Require(bool ok,string name){if(!ok)throw new Exception(name); Console.WriteLine("PASS "+name);}
byte[] Verified(string path,string hash){
    var bytes=File.ReadAllBytes(path);
    if(Convert.ToHexString(SHA256.HashData(bytes))!=hash)throw new InvalidDataException("Export hash");
    return bytes;
}
using var document=JsonDocument.Parse(Verified("fixture/manifest.json","2383C0F26F17AF3DC10605AA64DDADA25C8E0B92A74CAB6F54B729DDED67E386"));
var m=document.RootElement;
Require(m.GetProperty("protocol").GetInt32()==1 && m.GetProperty("schema").GetInt32()==1,"schema");
var data=new List<Snapshot>();
foreach(int id in new[]{1,2}){
    var hash=m.GetProperty("hashes").GetProperty(id.ToString()).GetString()!;
    var row=JsonSerializer.Deserialize<Snapshot>(Verified($"fixture/game-{id}.json",hash))!;
    Require(row==new Snapshot(1,id,id==1?2:1,id==1?2:-1),"Windows snapshot "+id);
    data.Add(row);
}
if(args[0]=="validate")return;
string Db(int id)=>(args[0]=="restore"?"copy":"game")+id;
foreach(var row in data){
    using var store=new Store(Db(row.Game),row.Game);
    if(args[0]=="import")store.Import(row);
    var expected=args[0]=="import"?row:row with {Sequence=row.Sequence+1,Position=row.Position+1};
    Require(store.Read()==expected,"persisted state "+row.Game);
    try{
        using var other=new Store(Db(3-row.Game),row.Game);
        throw new Exception("Foreign DB accepted");
    }catch(PostgresException e) when(e.SqlState=="42501"){
        Console.WriteLine("PASS foreign CONNECT denied 42501 game "+row.Game);
    }
}
using var a=new Peer(Db(1),1);
using var b=new Peer(Db(2),2);
Require((await a.Send(3,key:b.Key)).Code==2,"wrong API credential denied");
Require((await b.Send(version:2)).Code==1,"wrong protocol denied");
if(args[0]=="import"){
    var result=await Task.WhenAll(a.Send(3),b.Send(2));
    Require(result[0]==(0,3,3) && result[1]==(0,2,0),"parallel TCP moves");
}
Require(await a.Send(3)==(0,3,3) && await b.Send(2)==(0,2,0),"reconnect and replay");
if(args[0]=="restore"){
    Require(await a.Send(4)==(0,4,4),"destination writable");
    using var original=new Store("game1",1);
    Require(original.Read()==new Snapshot(1,1,3,3),"source unchanged");
}
Console.WriteLine("PASS phase "+args[0]);
