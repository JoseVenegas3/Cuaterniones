function Z = generar_ruido(N, semilla)
%GENERAR_RUIDO N filas de 15 normales estándar, idénticas a las de JavaScript.
%   Generador mulberry32 y transformación de Box-Muller. El estado solo avanza
%   sumando una constante, así que se puede calcular todo de una vez.
M = 2^32; n = N*15 + mod(N*15, 2);
a = uint32(mod(double(semilla) + (1:n)'*double(0x6d2b79f5), M));
t = imul(bitxor(a, bitshift(a, -15)), bitor(a, 1));
t = bitxor(uint32(mod(double(t) + double(imul(bitxor(t, bitshift(t, -7)), bitor(t, 61))), M)), t);
u = double(bitxor(t, bitshift(t, -14)))/M;
r = sqrt(-2*log(1 - u(1:2:end))); f = 2*pi*u(2:2:end);
z = [r.*cos(f), r.*sin(f)]';
Z = reshape(z(1:N*15), 15, N)';
end

function c = imul(a, b)
% Producto módulo 2^32, como Math.imul.
c = uint32(mod(uint64(a).*uint64(b), uint64(4294967296)));
end
