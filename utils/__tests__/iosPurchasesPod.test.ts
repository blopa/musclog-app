import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

// EAS runs `pod install` against the committed lock. RNPurchases pins an exact trunk pod, so a
// package bump without a matching lock fails the iOS build (docs/FIXES.md).
describe('iOS RevenueCat pod', () => {
  it('locks the PurchasesHybridCommon version the installed package asks for', () => {
    const wanted = read('node_modules/react-native-purchases/RNPurchases.podspec').match(
      /"PurchasesHybridCommon", '([^']+)'/
    )?.[1];
    const locked = read('ios/Podfile.lock').match(
      /^ {2}- PurchasesHybridCommon \(([^)=]+)\)/m
    )?.[1];

    expect(wanted).toBeDefined();
    expect(locked).toBe(wanted);
  });
});
