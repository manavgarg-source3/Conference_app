import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { encodeQRCode } from '../utils/qrcode';

interface QRCodeDisplayProps {
  value: string;
  size?: number;
  highContrast?: boolean;
}

export const QRCodeDisplay: React.FC<QRCodeDisplayProps> = ({
  value,
  size = 220,
  highContrast = false,
}) => {
  const matrix = useMemo(() => {
    try {
      return encodeQRCode(value);
    } catch {
      // Fallback matrix if encoding fails
      return Array.from({ length: 21 }, () => Array(21).fill(false));
    }
  }, [value]);

  const matrixSize = matrix.length;
  const cellSize = Math.max(2, Math.floor(size / matrixSize));
  const actualSize = cellSize * matrixSize;
  // ISO/IEC 18004 requires a four-module quiet zone around the symbol.
  const quietZone = cellSize * 4;

  const darkColor = highContrast ? '#000000' : '#1A2B49';
  const lightColor = '#FFFFFF';

  // Group adjacent horizontal modules in each row to optimize DOM elements
  const optimizedRows = useMemo(() => {
    return matrix.map((row) => {
      const segments: Array<{ isDark: boolean; length: number }> = [];
      let currentVal = row[0];
      let currentLen = 1;

      for (let i = 1; i < row.length; i++) {
        if (row[i] === currentVal) {
          currentLen++;
        } else {
          segments.push({ isDark: currentVal, length: currentLen });
          currentVal = row[i];
          currentLen = 1;
        }
      }
      segments.push({ isDark: currentVal, length: currentLen });
      return segments;
    });
  }, [matrix]);

  return (
    <View
      style={[
        styles.container,
        {
          width: actualSize + quietZone * 2,
          height: actualSize + quietZone * 2,
          backgroundColor: lightColor,
          borderColor: highContrast ? '#000000' : '#E2E8F0',
          borderWidth: highContrast ? 3 : 1,
        },
      ]}
      accessibilityRole="image"
      accessibilityLabel={`QR Code containing credential data for ${value.slice(0, 20)}`}
    >
      <View style={{ width: actualSize, height: actualSize }}>
        {optimizedRows.map((segments, rIdx) => (
          <View
            key={`r-${rIdx}`}
            style={{ flexDirection: 'row', height: cellSize }}
          >
            {segments.map((seg, sIdx) =>
              seg.isDark ? (
                <View
                  key={`s-${sIdx}`}
                  style={{
                    width: seg.length * cellSize,
                    height: cellSize,
                    backgroundColor: darkColor,
                  }}
                />
              ) : (
                <View
                  key={`s-${sIdx}`}
                  style={{
                    width: seg.length * cellSize,
                    height: cellSize,
                    backgroundColor: lightColor,
                  }}
                />
              )
            )}
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    alignSelf: 'center',
  },
});
