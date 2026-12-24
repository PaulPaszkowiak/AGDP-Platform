using System.Net;
using System.Net.Sockets;
using System.Diagnostics;
using System.Buffers.Binary;
using System.Security.Cryptography;

sealed class Peer:IDisposable
{
    readonly Process p;
    public readonly byte[] Key=RandomNumberGenerator.GetBytes(32);
    public readonly int Port;
    public readonly int Game;
    public Peer(string path,int game){
        Game=game;
        var cfg=new ProcessStartInfo(Environment.ProcessPath!){
            UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true
        };
        if(Path.GetFileNameWithoutExtension(Environment.ProcessPath)=="dotnet")
            cfg.ArgumentList.Add(typeof(Peer).Assembly.Location);
        foreach(var arg in new[]{"serve",path,game.ToString()})cfg.ArgumentList.Add(arg);
        cfg.Environment.Remove($"GAME{3-game}"); p=Process.Start(cfg)!;
        try{
            p.StandardInput.WriteLine(Convert.ToHexString(Key));
            p.StandardInput.Close();
            Port=int.Parse(p.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(8)).GetAwaiter().GetResult()!);
        }catch{Dispose();throw;}
    }
    public void Dispose(){
        if(!p.HasExited)p.Kill();
        if(!p.WaitForExit(3000))throw new TimeoutException();
        p.Dispose();
    }
    public async Task<(int Code,int Seq,int Position)> Send(int seq=0,byte direction=1,
        byte version=1,byte[]? key=null,int? game=null){
        using var limit=new CancellationTokenSource(3000);
        using var tcp=new TcpClient();
        await tcp.ConnectAsync(IPAddress.Loopback,Port,limit.Token);
        var stream=tcp.GetStream();
        byte[] frame=new byte[40];
        frame[0]=version; frame[1]=(byte)(game??Game); frame[2]=(byte)(seq==0?0:1); frame[3]=direction;
        BinaryPrimitives.WriteInt32BigEndian(frame.AsSpan(4),seq);
        (key??Key).CopyTo(frame,8);
        await stream.WriteAsync(frame.AsMemory(0,5),limit.Token);
        await stream.WriteAsync(frame.AsMemory(5),limit.Token);
        byte[] reply=new byte[9];
        await stream.ReadExactlyAsync(reply.AsMemory(0,1),limit.Token);
        if(reply[0]!=0)return(reply[0],0,0);
        await stream.ReadExactlyAsync(reply.AsMemory(1),limit.Token);
        return (0,BinaryPrimitives.ReadInt32BigEndian(reply.AsSpan(1)),BinaryPrimitives.ReadInt32BigEndian(reply.AsSpan(5)));
    }
}
