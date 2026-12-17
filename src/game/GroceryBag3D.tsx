import React, { useMemo } from 'react';
import { getProductById } from './ProductInventory';
import { ProductMesh3D } from './ProductModels';

/**
 * Shared realistic SUPER MART kraft/emerald paper grocery bag with twisted handles
 * and the actual purchased 3D products visible inside the open top.
 */
export const GroceryBag3D: React.FC<{
  productIds: string[];
}> = ({ productIds }) => {
  const bagItems = useMemo(
    () =>
      productIds
        .slice(0, 3)
        .map((id) => getProductById(id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [productIds]
  );

  return (
    <group position={[0, -0.14, 0]}>
      {/* Bag body */}
      <mesh castShadow position={[0, -0.02, 0]}>
        <boxGeometry args={[0.17, 0.28, 0.26]} />
        <meshStandardMaterial color="#b48653" roughness={0.85} />
      </mesh>
      {/* Emerald SUPER MART branding band */}
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[0.174, 0.085, 0.264]} />
        <meshStandardMaterial color="#059669" roughness={0.62} />
      </mesh>
      {/* Twisted paper loop handles */}
      {[-0.06, 0.06].map((hx, i) => (
        <mesh key={i} position={[hx, 0.14, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.045, 0.008, 6, 12, Math.PI]} />
          <meshStandardMaterial color="#78350f" roughness={0.9} />
        </mesh>
      ))}
      {/* Purchased groceries peeking out */}
      {bagItems.map((prod, idx) => (
        <group
          key={`${prod.id}-${idx}`}
          position={[idx % 2 === 0 ? -0.02 : 0.02, 0.06, (idx - 1) * 0.06]}
        >
          <ProductMesh3D product={prod} scale={0.55} />
        </group>
      ))}
    </group>
  );
};
