function S = simular_mision_simulink(P)
%SIMULAR_MISION_SIMULINK Corre mision_completa.slx. Devuelve lo mismo que simular_mision.
m = 'mision_completa'; load_system(m);
in = Simulink.SimulationInput(m); in = in.setVariable('P', P);
L = sim(in).logsout;
S.t = L.get('q_est').Values.Time;
for n = {'q','w','h','modo','q_est','beta_est','sigma','nis'}
    v = L.get(n{1}).Values; d = squeeze(v.Data);
    if size(d, 1) ~= numel(v.Time), d = d'; end
    S.(n{1}) = d(ismembertol(v.Time, S.t, 1e-9), :);
end
S.q = S.q(:, [2 3 4 1]);                  % la planta usa el orden de MathWorks
end
