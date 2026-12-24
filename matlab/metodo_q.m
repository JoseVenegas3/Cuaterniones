function q = metodo_q(b, r, a) %#codegen
%METODO_Q Davenport: autovector de K asociado a su mayor autovalor.
%   b, r: un vector por columna.  a: pesos 1/sigma^2.
B = b*diag(a)*r';
z = [B(2,3)-B(3,2); B(3,1)-B(1,3); B(1,2)-B(2,1)];
K = [B + B' - trace(B)*eye(3), z; z', trace(B)];
[V, D] = eig((K + K')/2);
[~, i] = max(real(diag(D)));
q = real(V(:, i)); q = q/norm(q);
end
