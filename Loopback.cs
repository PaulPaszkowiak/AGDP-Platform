using System;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Threading.Tasks;
using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(5));
using var server = new TcpListener(IPAddress.Loopback, 0);
server.Start();
var port = ((IPEndPoint)server.LocalEndpoint).Port;
async Task Check(byte version,byte expected) {
    using var client = new TcpClient();
    await client.ConnectAsync(IPAddress.Loopback,port,stop.Token);
    using var peer = await server.AcceptTcpClientAsync(stop.Token);
    byte[] buffer = { version };
    await client.GetStream().WriteAsync(buffer,stop.Token);
    await peer.GetStream().ReadExactlyAsync(buffer,stop.Token);
    buffer[0] = (byte)(Rules.Handshake(buffer[0]) ? 1 : 0);
    await peer.GetStream().WriteAsync(buffer,stop.Token);
    await client.GetStream().ReadExactlyAsync(buffer,stop.Token);
    if(buffer[0]!=expected) throw new Exception("Protocol");
}
await Check(1,1);
await Check(2,0);
Console.WriteLine("PASS loopback 2/2");
