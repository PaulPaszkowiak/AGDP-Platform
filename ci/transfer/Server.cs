using System.Net;
using System.Net.Sockets;
using System.Buffers.Binary;
using System.Security.Cryptography;

static class Server
{
    // Private loopback test protocol only. No public listener or production secrets.
    public static async Task Run(string path,int game){
        byte[] key=Convert.FromHexString(Console.ReadLine()!);
        using var store=new Store(path,game);
        using var listener=new TcpListener(IPAddress.Loopback,0);
        listener.Start();
        Console.WriteLine(((IPEndPoint)listener.LocalEndpoint).Port);
        using var life=new CancellationTokenSource(TimeSpan.FromSeconds(45));
        try{
            while(true){
                using var client=await listener.AcceptTcpClientAsync(life.Token);
                using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(2));
                try{
                    var stream=client.GetStream();
                    byte[] frame=new byte[40];
                    await stream.ReadExactlyAsync(frame,timeout.Token);
                    if(frame[0]!=1){await stream.WriteAsync(new byte[]{1},timeout.Token);continue;}
                    if(frame[1]!=game || !CryptographicOperations.FixedTimeEquals(key,frame.AsSpan(8))){
                        await stream.WriteAsync(new byte[]{2},timeout.Token);continue;
                    }
                    int seq=BinaryPrimitives.ReadInt32BigEndian(frame.AsSpan(4));
                    var state=store.Read();
                    if(frame[2]==1){
                        if(seq<1 || seq>state.Sequence+1 || frame[3]>1){
                            await stream.WriteAsync(new byte[]{3},timeout.Token);continue;
                        }
                        state=store.Move(seq,frame[3]==1?1:-1);
                    }else if(frame[2]!=0){await stream.WriteAsync(new byte[]{3},timeout.Token);continue;}
                    byte[] reply=new byte[9];
                    BinaryPrimitives.WriteInt32BigEndian(reply.AsSpan(1),state.Sequence);
                    BinaryPrimitives.WriteInt32BigEndian(reply.AsSpan(5),state.Position);
                    await stream.WriteAsync(reply,timeout.Token);
                }catch(IOException){}catch(OperationCanceledException){}
            }
        }catch(OperationCanceledException) when(life.IsCancellationRequested){}
    }
}
