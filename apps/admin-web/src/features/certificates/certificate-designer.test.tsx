import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CertificateCanvas } from './components/certificate-canvas';
import { FieldInspectorPanel } from './components/field-inspector-panel';
import { certificateApi } from './api/certificate-api';
import type {
  CertificateFieldConfig,
  CertificateFieldSource,
  CertificateFontDefinition,
} from './api/certificate-types';

vi.mock('@/components/providers/session-provider', () => ({
  useSession: () => ({ accessToken: 'test-token' }),
}));

vi.mock('@/lib/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/client')>('@/lib/api/client');
  return {
    ...actual,
    apiRequest: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  };
});

const SAMPLE_REGISTRY: CertificateFieldSource[] = [
  {
    sourceKey: 'recipient.fullName',
    category: 'RECIPIENT',
    label: 'Recipient Full Name',
    dataType: 'STRING',
    description: 'Full name',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'UTF-8',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Dr. Aarav Sharma',
    longSampleValue: 'Prof. Dr. Venkatanarasimharajuvaripeta Subramanian',
  },
  {
    sourceKey: 'custom.staticText',
    category: 'CUSTOM',
    label: 'Static Custom Text',
    dataType: 'STATIC_TEXT',
    description: 'Fixed text',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Static',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Awarded with honor',
    longSampleValue: 'Awarded with highest scholarly honor',
  },
];

const SAMPLE_FONTS: CertificateFontDefinition[] = [
  {
    key: 'DEJAVU_SERIF',
    label: 'DejaVu Serif',
    cssFamily: 'CertDejaVuSerif',
    license: 'Open',
    weights: [
      { weight: 400, label: 'Regular', fileName: 'DejaVuSerif.ttf', publicUrl: '/fonts/certificates/DejaVuSerif.ttf' },
      { weight: 700, label: 'Bold', fileName: 'DejaVuSerif-Bold.ttf', publicUrl: '/fonts/certificates/DejaVuSerif-Bold.ttf' },
    ],
  },
];

const SAMPLE_FIELD: CertificateFieldConfig = {
  id: 'fld_1',
  sourceKey: 'recipient.fullName',
  label: 'Recipient Full Name',
  fieldType: 'DYNAMIC',
  x: 0.2,
  y: 0.4,
  width: 0.6,
  height: 0.1,
  maxWidth: 0.6,
  zIndex: 1,
  fontFamily: 'DEJAVU_SERIF',
  fontSize: 36,
  fontWeight: 700,
  lineHeight: 1.25,
  textAlign: 'CENTER',
  verticalAlign: 'MIDDLE',
  color: '#142642',
  overflowPolicy: 'WRAP_AND_SHRINK',
  autoShrink: true,
  visible: true,
  optional: false,
};

describe('Certificate Visual Designer & Field Inspector', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders fields at canonical normalized coordinates unaffected by zoom', () => {
    const onUpdateField = vi.fn();
    render(
      <CertificateCanvas
        editionId="ed-1"
        backgroundAssetId={null}
        canvasWidthPx={1200}
        canvasHeightPx={850}
        fields={[SAMPLE_FIELD]}
        selectedFieldId="fld_1"
        zoom={1.5}
        showOverlays={true}
        previewMode="SAMPLE"
        clickToAddMode={false}
        fieldRegistry={SAMPLE_REGISTRY}
        fonts={SAMPLE_FONTS}
        resolvedSampleValues={{ 'recipient.fullName': 'Dr. Aarav Sharma' }}
        resolvedLongValues={{ 'recipient.fullName': 'Very Long Name' }}
        onSelectField={vi.fn()}
        onAddFieldAt={vi.fn()}
        onUpdateField={onUpdateField}
        onRequestDeleteField={vi.fn()}
      />
    );

    const fieldEl = screen.getByTestId('canvas-field-fld_1');
    expect(fieldEl).toHaveStyle({ left: '20%', top: '40%', width: '60%', height: '10%' });
    expect(screen.getByText('Dr. Aarav Sharma')).toBeInTheDocument();
  });

  it('updates typography and toggles long-name preview in FieldInspectorPanel', () => {
    const onUpdateField = vi.fn();
    render(
      <FieldInspectorPanel
        selectedField={SAMPLE_FIELD}
        fieldRegistry={SAMPLE_REGISTRY}
        fonts={SAMPLE_FONTS}
        onAddDefaultField={vi.fn()}
        onUpdateField={onUpdateField}
        onDuplicateField={vi.fn()}
        onRequestDeleteField={vi.fn()}
      />
    );

    expect(screen.getByText('Dr. Aarav Sharma')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Test long name' }));
    expect(
      screen.getByText('Prof. Dr. Venkatanarasimharajuvaripeta Subramanian')
    ).toBeInTheDocument();

    const sizeInput = screen.getByDisplayValue('36');
    fireEvent.change(sizeInput, { target: { value: '48' } });
    expect(onUpdateField).toHaveBeenCalledWith('fld_1', { fontSize: 48 }, true);
  });

  it('calls backend API endpoints with edition scoping', async () => {
    await certificateApi.listTemplates('tok', 'edition-99', { status: 'ACTIVE', page: 2 });
    const { apiRequest } = await import('@/lib/api/client');
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-99/certificates/templates?page=2&status=ACTIVE',
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } })
    );
  });
});
