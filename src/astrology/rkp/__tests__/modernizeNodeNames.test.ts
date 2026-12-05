import { displayPlanetName, modernizeNodeNames } from '../nomenclature';

describe('node names in stored text', () => {
  it('re-displays the earlier node names as Rahu and Ketu', () => {
    expect(modernizeNodeNames('Ras al-Tinnin weighs on the 11th Ghar.')).toBe(
      'Rahu weighs on the 11th Ghar.',
    );
    expect(
      modernizeNodeNames('Ras al-Tinnin, Mirrikh and Dhanab al-Tinnin weigh on the 11th Ghar.'),
    ).toBe('Rahu, Mirrikh and Ketu weigh on the 11th Ghar.');
    expect(modernizeNodeNames('Dhanab, the shadow point of separation')).toBe(
      'Ketu, the shadow point of separation',
    );
    expect(modernizeNodeNames('Ras and Dhanab')).toBe('Rahu and Ketu');
  });

  it('leaves other text, and the new names, unchanged', () => {
    const text =
      'Rahu and Ketu are shown; Mirrikh and Zuhal too. Rasa and Dhanabs are other words.';
    expect(modernizeNodeNames(text)).toBe(text);
  });

  it('maps single planet names for labels', () => {
    expect(displayPlanetName('Ras')).toBe('Rahu');
    expect(displayPlanetName('Dhanab al-Tinnin')).toBe('Ketu');
    expect(displayPlanetName('Zuhal')).toBe('Zuhal');
  });
});
