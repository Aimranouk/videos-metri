import type { Stage } from '../src';

/** Builds an example's stage on a canvas; URL params allow per-example options. */
export type MakeStage = (canvas: HTMLCanvasElement, params: URLSearchParams) => Stage;

/**
 * Every example, by name. Scenes load lazily, so this list can be read anywhere
 * (the player, the render script) without pulling in the scenes themselves.
 */
export const EXAMPLES: Record<string, () => Promise<MakeStage>> = {
  pieza: async () => {
    const { PiezaScene } = await import('./pieza/main');
    return canvas => new PiezaScene(canvas);
  },
  grulla: async () => {
    const { GrullaScene } = await import('./grulla/main');
    return canvas => new GrullaScene(canvas);
  },
  parte: async () => {
    const { ParteScene } = await import('./parte/main');
    return canvas => new ParteScene(canvas);
  },
  nivel: async () => {
    const { NivelScene } = await import('./nivel/main');
    return canvas => new NivelScene(canvas);
  },
  colmena: async () => {
    const { ColmenaScene } = await import('./colmena/main');
    return canvas => new ColmenaScene(canvas);
  },
  matrioska: async () => {
    const { MatrioskaScene } = await import('./matrioska/main');
    return canvas => new MatrioskaScene(canvas);
  },
  rosca: async () => {
    const { RoscaScene } = await import('./rosca/main');
    return canvas => new RoscaScene(canvas);
  },
  bandeja: async () => {
    const { BandejaScene } = await import('./bandeja/main');
    return canvas => new BandejaScene(canvas);
  },
  orilla: async () => {
    const { OrillaScene } = await import('./orilla/main');
    return canvas => new OrillaScene(canvas);
  },
  foso: async () => {
    const { FosoScene } = await import('./foso/main');
    return canvas => new FosoScene(canvas);
  },
  pliegues: async () => {
    const { PlieguesScene } = await import('./pliegues/main');
    return canvas => new PlieguesScene(canvas);
  },
  nevada: async () => {
    const { NevadaScene } = await import('./nevada/main');
    return canvas => new NevadaScene(canvas);
  },
  tinta: async () => {
    const { TintaScene } = await import('./tinta/main');
    return canvas => new TintaScene(canvas);
  },
  cinta: async () => {
    const { CintaScene } = await import('./cinta/main');
    return canvas => new CintaScene(canvas);
  },
  ceras: async () => {
    const { CerasScene } = await import('./ceras/main');
    return canvas => new CerasScene(canvas);
  },
  encia: async () => {
    const { EnciaScene } = await import('./encia/main');
    return canvas => new EnciaScene(canvas);
  },
  cuco: async () => {
    const { CucoScene } = await import('./cuco/main');
    return canvas => new CucoScene(canvas);
  },
  gancho: async () => {
    const { GanchoScene } = await import('./gancho/main');
    return canvas => new GanchoScene(canvas);
  },
  teclado: async () => {
    const { TecladoScene } = await import('./teclado/main');
    return canvas => new TecladoScene(canvas);
  },
  tumba: async () => {
    const { TumbaScene } = await import('./tumba/main');
    return canvas => new TumbaScene(canvas);
  },
  iceberg: async () => {
    const { IcebergScene } = await import('./iceberg/main');
    return canvas => new IcebergScene(canvas);
  },
  balda: async () => {
    const { BaldaScene } = await import('./balda/main');
    return canvas => new BaldaScene(canvas);
  },
  cruce: async () => {
    const { CruceScene } = await import('./cruce/main');
    return canvas => new CruceScene(canvas);
  },
  nevera: async () => {
    const { NeveraScene } = await import('./nevera/main');
    return canvas => new NeveraScene(canvas);
  },
  huerto: async () => {
    const { HuertoScene } = await import('./huerto/main');
    return canvas => new HuertoScene(canvas);
  },
  orbita: async () => {
    const { OrbitaScene } = await import('./orbita/main');
    return canvas => new OrbitaScene(canvas);
  },
  abismo: async () => {
    const { AbismoScene } = await import('./abismo/main');
    return canvas => new AbismoScene(canvas);
  },
  trastero: async () => {
    const { TrasteroScene } = await import('./trastero/main');
    return canvas => new TrasteroScene(canvas);
  },
  tablero: async () => {
    const { TableroScene } = await import('./tablero/main');
    return canvas => new TableroScene(canvas);
  },
  tambor: async () => {
    const { TamborScene } = await import('./tambor/main');
    return canvas => new TamborScene(canvas);
  },
  hands: async () => {
    const { HandsScene } = await import('./hands/main');
    return canvas => new HandsScene(canvas);
  },
  embers: async () => {
    const { EmbersScene } = await import('./embers/main');
    return canvas => new EmbersScene(canvas);
  },
  light: async () => {
    const { LightScene } = await import('./light/main');
    return canvas => new LightScene(canvas);
  },
  kite: async () => {
    const { KiteScene } = await import('./kite/main');
    return (canvas, params) => {
      const lab = params.get('lab');
      return new KiteScene(canvas, lab ? { bone: lab, zoom: 3 } : undefined);
    };
  },
  rooftops: async () => {
    const { RooftopsScene } = await import('./rooftops/main');
    return canvas => new RooftopsScene(canvas);
  },
  demo: async () => {
    const { DemoScene } = await import('./demo/main');
    return canvas => new DemoScene(canvas);
  },
  rain: async () => {
    const { RainScene } = await import('./rain/main');
    return canvas => new RainScene(canvas);
  },
  snow: async () => {
    const { SnowScene } = await import('./snow/main');
    return canvas => new SnowScene(canvas);
  },
  chat: async () => {
    const { ChatScene } = await import('./chat/main');
    return canvas => new ChatScene(canvas);
  },
  palomas: async () => {
    const { PalomasScene } = await import('./palomas/main');
    return canvas => new PalomasScene(canvas);
  },
  minutos: async () => {
    const { MinutosScene } = await import('./minutos/main');
    return canvas => new MinutosScene(canvas);
  },
  chisme: async () => {
    const { ChismeScene } = await import('./chisme/main');
    return canvas => new ChismeScene(canvas);
  },
  sea: async () => {
    const { SeaScene } = await import('./sea/main');
    return canvas => new SeaScene(canvas);
  },
  repisa: async () => {
    const { RepisaScene } = await import('./repisa/main');
    return canvas => new RepisaScene(canvas);
  },
  cepillo: async () => {
    const { CepilloScene } = await import('./cepillo/main');
    return canvas => new CepilloScene(canvas);
  },
  bombo: async () => {
    const { BomboScene } = await import('./bombo/main');
    return canvas => new BomboScene(canvas);
  },
  polvora: async () => {
    const { PolvoraScene } = await import('./polvora/main');
    return canvas => new PolvoraScene(canvas);
  },
  buzon: async () => {
    const { BuzonScene } = await import('./buzon/main');
    return canvas => new BuzonScene(canvas);
  },
};
