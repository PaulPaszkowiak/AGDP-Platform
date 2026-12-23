public static class Rules { public static int Step(int input) => System.Math.Clamp(input,-1,1); public static bool Handshake(int version) => version == 1; }
