package adcs.capella;

import java.util.*;
import org.eclipse.draw2d.geometry.Rectangle;
import org.eclipse.emf.ecore.EObject;
import org.eclipse.gmf.runtime.notation.*;
import org.eclipse.gmf.runtime.notation.datatype.RelativeBendpoint;
import org.eclipse.sirius.business.api.session.Session;
import org.eclipse.sirius.diagram.*;
import org.eclipse.sirius.diagram.business.api.helper.display.*;
import org.eclipse.sirius.diagram.ui.business.api.helper.graphicalfilters.CompositeFilterApplicationBuilder;
import org.eclipse.sirius.diagram.ui.business.api.view.SiriusGMFHelper;
import org.polarsys.capella.core.data.capellacore.NamedElement;
import org.polarsys.capella.core.data.fa.ComponentPort;

/** Ubica las cajas donde dice cada vista y reparte los puertos en el lado que mira al otro extremo de la línea. */
final class Orden {
  /** Cuánto se corren los hijos de una caja respecto de su esquina, y cuánto entra un puerto en su caja. */
  private static final int DENTRO_X = 0, DENTRO_Y = 0, MUERDE = 8, PUERTO = 10;
  private final Session sesion;
  private final Map<String, Rectangle> sitios = new HashMap<>();
  /** Puertos con lugar fijo: «caja/puerto» y su «lado porcentaje». */
  private final Map<String, String> fijos = new HashMap<>();
  private final Map<EObject, Rectangle> puestos = new HashMap<>();

  /**
   * `plano`: una línea por caja, «nombre: x y ancho alto», en píxeles desde la esquina del diagrama.
   * Un puerto se ubica solo, salvo que una línea «caja/puerto: lado porcentaje» diga dónde va (N, S, E, O).
   */
  Orden(Session sesion, String plano) {
    this.sesion = sesion;
    plano.lines().map(String::trim).filter(l -> !l.isEmpty()).forEach(l -> {
      int i = l.lastIndexOf(':');
      if (l.contains("/")) { fijos.put(l.substring(0, i), l.substring(i + 1).trim()); return; }
      int[] n = Arrays.stream(l.substring(i + 1).trim().split(" +")).mapToInt(Integer::parseInt).toArray();
      sitios.put(l.substring(0, i), new Rectangle(n[0], n[1], n[2], n[3]));
    });
  }

  static String nombre(DDiagramElement e) {
    return e.getTarget() instanceof NamedElement n && n.getName() != null ? n.getName() : "";
  }

  void aplicar(DDiagram g) {
    Set<String> faltan = new TreeSet<>(), sobran = new TreeSet<>(sitios.keySet());
    for (DDiagramElement e : g.getDiagramElements()) {
      if (!e.isVisible() || !(e instanceof AbstractDNode n) || esPuerto(n)) continue;
      Rectangle r = sitios.get(nombre(n));
      if (r == null) { faltan.add(nombre(n)); continue; }
      sobran.remove(nombre(n));
      puestos.put(n, r);
    }
    puestos.forEach((e, r) -> {
      Rectangle padre = puestos.get(e.eContainer());
      poner((DDiagramElement) e, padre == null ? r : r.getTranslated(-padre.x - DENTRO_X, -padre.y - DENTRO_Y));
    });
    puertos(g);
    paralelas(g);
    if (!faltan.isEmpty() || !sobran.isEmpty()) System.out.println("  sin ubicar: " + faltan + "  sin usar: " + sobran);
  }

  /** Aplica los filtros activos y esconde los puertos de componentes que quedan sin líneas a la vista. */
  static void visibilidad(DDiagram g, Session sesion) {
    new CompositeFilterApplicationBuilder(g).computeCompositeFilterApplications();
    DisplayServiceManager.INSTANCE.getDisplayService(DisplayMode.NORMAL).refreshAllElementsVisibility(g);
    if (!g.getEdges().isEmpty()) for (DDiagramElement e : g.getDiagramElements())
      if (e instanceof DNode n && n.getTarget() instanceof ComponentPort
          && g.getEdges().stream().noneMatch(l -> l.isVisible() && (l.getSourceNode() == n || l.getTargetNode() == n))) {
        n.getGraphicalFilters().add(DiagramFactory.eINSTANCE.createHideFilter());
        n.setVisible(false);
      }
    for (DDiagramElement e : g.getDiagramElements()) {
      View w = SiriusGMFHelper.getGmfView(e, sesion);
      if (w != null && w.isVisible() != e.isVisible()) w.setVisible(e.isVisible());
    }
  }

  /** Separa las líneas que unen las mismas dos cajas, para que no queden una sobre otra. */
  private void paralelas(DDiagram g) {
    Map<Set<EObject>, List<DEdge>> pares = new LinkedHashMap<>();
    for (DEdge e : g.getEdges())
      if (puestos.containsKey(e.getSourceNode()) && puestos.containsKey(e.getTargetNode())) pares.computeIfAbsent(Set.of(e.getSourceNode(), e.getTargetNode()), k -> new ArrayList<>()).add(e);
    pares.values().stream().filter(l -> l.size() > 1).forEach(l -> {
      l.sort(Comparator.comparing(e -> puestos.get(e.getSourceNode()).x)); // primero las que van hacia la derecha
      for (int i = 0; i < l.size(); i++) {
        Edge e = SiriusGMFHelper.getGmfEdge(l.get(i), sesion);
        if (e == null) continue;
        String id = "(0.5," + (0.2 + 0.6 * i / (l.size() - 1)) + ")";
        for (boolean sale : new boolean[] {true, false}) {
          IdentityAnchor a = NotationFactory.eINSTANCE.createIdentityAnchor();
          a.setId(id);
          if (sale) e.setSourceAnchor(a); else e.setTargetAnchor(a);
        }
        RelativeBendpoints b = NotationFactory.eINSTANCE.createRelativeBendpoints();
        b.setPoints(List.of(new RelativeBendpoint(0, 0, 0, 0), new RelativeBendpoint(0, 0, 0, 0)));
        e.setBendpoints(b);
      }
    });
  }

  private static boolean esPuerto(AbstractDNode n) {
    return n.eContainer() instanceof AbstractDNode p && p.getOwnedBorderedNodes().contains(n);
  }

  private void poner(DDiagramElement e, Rectangle r) {
    Node n = SiriusGMFHelper.getGmfNode(e, sesion);
    if (n == null) return;
    Bounds b = NotationFactory.eINSTANCE.createBounds();
    b.setX(r.x); b.setY(r.y); b.setWidth(r.width); b.setHeight(r.height);
    n.setLayoutConstraint(b);
  }

  private void puertos(DDiagram g) {
    Map<DNode, List<Rectangle>> otros = new LinkedHashMap<>();
    for (DEdge e : g.getEdges()) {
      if (!e.isVisible() || !(e.getSourceNode() instanceof DNode a) || !(e.getTargetNode() instanceof DNode b) || !esPuerto(a) || !esPuerto(b)) continue;
      if (a.eContainer() == b.eContainer() || a.eContainer().eContainer() == b.eContainer() || b.eContainer().eContainer() == a.eContainer()) continue;
      otros.computeIfAbsent(a, k -> new ArrayList<>()).add(puestos.get(b.eContainer()));
      otros.computeIfAbsent(b, k -> new ArrayList<>()).add(puestos.get(a.eContainer()));
    }
    // Lado por el que sale cada línea: el que tenga más espacio libre entre las dos cajas
    Map<EObject, Map<Character, TreeMap<Double, DNode>>> lados = new LinkedHashMap<>();
    otros.forEach((p, rs) -> {
      Rectangle yo = puestos.get(p.eContainer()), r = null;
      String fijo = fijos.get(nombre((DDiagramElement) p.eContainer()) + "/" + nombre(p));
      if (yo == null) return;
      if (fijo != null) { pegar(p, yo, fijo.charAt(0), Integer.parseInt(fijo.substring(2)) / 100.0); return; }
      char lado = 'E';
      int mayor = Integer.MIN_VALUE;
      for (Rectangle o : rs) {
        if (o == null) continue;
        int[] libre = {o.x - yo.right(), yo.x - o.right(), o.y - yo.bottom(), yo.y - o.bottom()};
        for (int i = 0; i < 4; i++) if (libre[i] > mayor) { mayor = libre[i]; lado = "EOSN".charAt(i); r = o; }
      }
      if (r == null) return;
      double orden = lado == 'E' || lado == 'O' ? r.getCenter().y : r.getCenter().x;
      TreeMap<Double, DNode> fila = lados.computeIfAbsent(p.eContainer(), k -> new HashMap<>()).computeIfAbsent(lado, k -> new TreeMap<>());
      while (fila.containsKey(orden)) orden += 0.01;
      fila.put(orden, p);
    });
    lados.forEach((caja, porLado) -> porLado.forEach((lado, fila) -> {
      Rectangle c = puestos.get(caja);
      int i = 0, n = fila.size();
      for (DNode p : fila.values()) pegar(p, c, lado, ++i / (n + 1.0));
    }));
  }

  /** Pega un puerto a un lado de la caja, a una fracción de su largo. */
  private void pegar(DNode p, Rectangle c, char lado, double donde) {
    int x = (int) (c.width * donde) - PUERTO / 2, y = (int) (c.height * donde) - PUERTO / 2;
    poner(p, new Rectangle(lado == 'E' ? c.width - MUERDE : lado == 'O' ? MUERDE - PUERTO : x, lado == 'S' ? c.height - MUERDE : lado == 'N' ? MUERDE - PUERTO : y, PUERTO, PUERTO));
  }
}
