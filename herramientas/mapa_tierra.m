% Genera web/vendor/tierra.png con el relieve de 1 grado (topo.mat) que trae MATLAB.
salida = fullfile(fileparts(fileparts(mfilename('fullpath'))), 'web', 'vendor', 'tierra.png');
T = load('topo.mat'); Z = [T.topo(:,181:360) T.topo(:,1:180)];   % longitud -180..180
Z = [Z(:,end-2:end) Z Z(:,1:3)]; Z = [Z(3:-1:1,:); Z; Z(end:-1:end-2,:)];
[X, Y] = meshgrid(linspace(-180,180,1025), linspace(90,-90,512)); X = X(:,1:1024);  Y = Y(:,1:1024);
H = interp2(-182.5:1:182.5, -92.5:1:92.5, Z, X, Y, 'cubic');
C = 2*ones(size(H)); C(H < -3500) = 1; C(H > -200) = 3; C(H > 0) = 4; C(H > 1000) = 5; C(H > 2500) = 6;
C(H > 0 & (Y < -63 | (Y > 60 & H > 1300 & X > -60 & X < -18))) = 7;
hex = {'b3c8e0','bfd1e6','cfdeed','93b39c','a9bb95','c4bd9c','f5f8fb'};
M = cell2mat(cellfun(@(h) sscanf(h,'%2x')'/255, hex', 'UniformOutput', false));
imwrite(uint8(C-1), M, salida);
