function [B, r, rhat, vhat, n] = ambiente(t, P) %#codegen
%AMBIENTE Órbita circular y campo magnético de dipolo, en ejes inerciales.
r = P.radioTierra + P.altura;
n = sqrt(P.mu / r^3);
u = n*t; ci = cos(P.inclinacion); si = sin(P.inclinacion);
rhat = [cos(u); sin(u)*ci; sin(u)*si];
vhat = [-sin(u); cos(u)*ci; cos(u)*si];
polo = [0; 0; 1];
B = P.B0*(P.radioTierra/r)^3 * (polo - 3*(polo'*rhat)*rhat);
end
