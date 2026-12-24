function q = matriz_a_q(A) %#codegen
%MATRIZ_A_Q Matriz de actitud a cuaternión, escalar al final (Shepperd).
t = trace(A);
[~, i] = max([diag(A); t]);
switch i
    case 1, q = [1+2*A(1,1)-t; A(1,2)+A(2,1); A(1,3)+A(3,1); A(2,3)-A(3,2)];
    case 2, q = [A(2,1)+A(1,2); 1+2*A(2,2)-t; A(2,3)+A(3,2); A(3,1)-A(1,3)];
    case 3, q = [A(3,1)+A(1,3); A(3,2)+A(2,3); 1+2*A(3,3)-t; A(1,2)-A(2,1)];
    otherwise, q = [A(2,3)-A(3,2); A(3,1)-A(1,3); A(1,2)-A(2,1); 1+t];
end
q = q/norm(q);
end
