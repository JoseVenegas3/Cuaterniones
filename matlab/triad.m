function q = triad(b1, b2, r1, r2) %#codegen
%TRIAD Actitud con dos vectores. Confía por completo en el primero.
M = @(u, v) [u/norm(u), cross(u,v)/norm(cross(u,v)), cross(u, cross(u,v))/norm(cross(u, cross(u,v)))];
q = matriz_a_q(M(b1, b2) * M(r1, r2)');
end
