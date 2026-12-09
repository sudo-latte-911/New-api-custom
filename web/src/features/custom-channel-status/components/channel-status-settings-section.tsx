/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CheckCircle2, Loader2, Play, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import * as z from 'zod'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { DateTimePicker } from '@/components/datetime-picker'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  SettingsForm,
  SettingsSwitchContent,
  SettingsSwitchItem,
} from '@/features/system-settings/components/settings-form-layout'
import { SettingsPageFormActions } from '@/features/system-settings/components/settings-page-context'
import { SettingsSection } from '@/features/system-settings/components/settings-section'
import { useUpdateOption } from '@/features/system-settings/hooks/use-update-option'
import { safeNumberFieldProps } from '@/features/system-settings/utils/numeric-field'
import { formatTimestampToDate } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

import {
  clearChannelStatusCache,
  fetchChannelStatusProbeStatus,
  runChannelStatusProbe,
} from '../api'

export interface ChannelStatusSettingsValues {
  'channel_status_setting.cache_hit_rate_enabled': boolean
  'channel_status_setting.cache_hit_rate_minutes': number
  'channel_status_setting.probe_enabled': boolean
  'channel_status_setting.probe_interval_minutes': number
  'channel_status_setting.probe_concurrency': number
  'channel_status_setting.probe_timeout_seconds': number
  'channel_status_setting.retention_hours': number
}

const QUICK_PICKS = [
  { labelKey: '10 minutes ago', minutes: 10 },
  { labelKey: '30 minutes ago', minutes: 30 },
  { labelKey: '1 hour ago', minutes: 60 },
]

function ElapsedSeconds({ since }: { since: number }) {
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const sec = Math.max(0, Math.round(nowMs / 1000 - since))
  return <>{sec}s</>
}

interface ChannelStatusSettingsSectionProps {
  defaultValues: ChannelStatusSettingsValues
}

export function ChannelStatusSettingsSection({
  defaultValues,
}: ChannelStatusSettingsSectionProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const updateOption = useUpdateOption()

  const schema = useMemo(
    () =>
      z.object({
        cache_hit_rate_enabled: z.boolean(),
        cache_hit_rate_minutes: z
          .number()
          .int(t('Enter a whole number from 5 to 1440'))
          .min(5, t('Enter a whole number from 5 to 1440'))
          .max(1440, t('Enter a whole number from 5 to 1440')),
        probe_enabled: z.boolean(),
        probe_interval_minutes: z
          .number()
          .int(t('Enter a whole number from 1 to 1440'))
          .min(1, t('Enter a whole number from 1 to 1440'))
          .max(1440, t('Enter a whole number from 1 to 1440')),
        probe_concurrency: z
          .number()
          .int(t('Enter a positive integer'))
          .min(1, t('Channel test concurrency must be between 1 and 32'))
          .max(32, t('Channel test concurrency must be between 1 and 32')),
        probe_timeout_seconds: z
          .number()
          .int(t('Enter a whole number from 5 to 120'))
          .min(5, t('Enter a whole number from 5 to 120'))
          .max(120, t('Enter a whole number from 5 to 120')),
        retention_hours: z
          .number()
          .int(t('Enter a whole number from 24 to 720'))
          .min(24, t('Enter a whole number from 24 to 720'))
          .max(720, t('Enter a whole number from 24 to 720')),
      }),
    [t]
  )

  const normalizedDefaults = useMemo(
    () => ({
      cache_hit_rate_enabled:
        defaultValues['channel_status_setting.cache_hit_rate_enabled'],
      cache_hit_rate_minutes:
        defaultValues['channel_status_setting.cache_hit_rate_minutes'],
      probe_enabled: defaultValues['channel_status_setting.probe_enabled'],
      probe_interval_minutes:
        defaultValues['channel_status_setting.probe_interval_minutes'],
      probe_concurrency:
        defaultValues['channel_status_setting.probe_concurrency'],
      probe_timeout_seconds:
        defaultValues['channel_status_setting.probe_timeout_seconds'],
      retention_hours: defaultValues['channel_status_setting.retention_hours'],
    }),
    [defaultValues]
  )

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: normalizedDefaults,
  })

  useEffect(() => {
    form.reset(normalizedDefaults)
  }, [normalizedDefaults, form])

  const { dirtyFields, isDirty, isSubmitting } = form.formState
  const isBusy = updateOption.isPending || isSubmitting

  const onSubmit = async (values: z.infer<typeof schema>) => {
    const entries = (Object.keys(values) as Array<keyof typeof values>).filter(
      (k) => Boolean(dirtyFields[k]) && values[k] !== normalizedDefaults[k]
    )

    if (entries.length === 0) {
      toast.info(t('No changes to save'))
      return
    }

    for (const key of entries) {
      await updateOption.mutateAsync({
        key: `channel_status_setting.${key}`,
        value: String(values[key]),
      })
    }
    form.reset(values)
    void queryClient.invalidateQueries({ queryKey: ['group-health'] })
  }

  // Probe status & manual trigger
  const probeStatusQuery = useQuery({
    queryKey: ['channel-status-probe-task'],
    queryFn: fetchChannelStatusProbeStatus,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'pending' || status === 'running' ? 2000 : false
    },
  })

  const currentProbe = probeStatusQuery.data
  const probeRunning =
    currentProbe?.status === 'pending' || currentProbe?.status === 'running'

  const startProbeMutation = useMutation({
    mutationFn: runChannelStatusProbe,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['channel-status-probe-task'],
      })
      void queryClient.invalidateQueries({ queryKey: ['group-health'] })
      toast.success(t('Channel status probe started'))
    },
    onError: (err) => handleServerError(err),
    meta: { errorToast: false },
  })

  // Clear cache records
  const [clearMode, setClearMode] = useState<'before' | 'all'>('before')
  const [clearDate, setClearDate] = useState<Date | undefined>(
    () => new Date(Date.now() - 30 * 60 * 1000)
  )
  const [confirmClearOpen, setConfirmClearOpen] = useState(false)

  const clearMutation = useMutation({
    mutationFn: () =>
      clearChannelStatusCache(
        clearMode === 'all' || !clearDate
          ? 0
          : Math.floor(clearDate.getTime() / 1000)
      ),
    onSuccess: () => {
      setConfirmClearOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['group-health'] })
      toast.success(t('Cache records cleared.'))
    },
    onError: (err) => handleServerError(err),
    meta: { errorToast: false },
  })

  const clearDesc =
    clearMode === 'all'
      ? t(
          'All stored cache hit rate counts are deleted, for every group. The rates fill in again from new requests. This cannot be undone.'
        )
      : t(
          'Cache hit rate counts from before {{time}} are deleted, for every group. This cannot be undone.',
          {
            time: clearDate
              ? formatTimestampToDate(clearDate.getTime(), 'milliseconds')
              : '',
          }
        )

  return (
    <SettingsSection title={t('Channel status page')}>
      <p className='text-muted-foreground text-sm'>
        {t(
          'What the channel status page shows and how background status polling runs.'
        )}
      </p>

      <Form {...form}>
        <SettingsForm onSubmit={form.handleSubmit(onSubmit)}>
          <SettingsPageFormActions
            onSave={form.handleSubmit(onSubmit)}
            onReset={() => form.reset(normalizedDefaults)}
            isSaving={isBusy}
            isResetDisabled={!isDirty}
          />

          <FormField
            control={form.control}
            name='cache_hit_rate_enabled'
            render={({ field }) => (
              <SettingsSwitchItem>
                <SettingsSwitchContent>
                  <FormLabel>{t('Show the cache hit rate')}</FormLabel>
                  <FormDescription>
                    {t(
                      'Each group card shows cache reads ÷ (input + cache writes + cache reads) over real user requests. A request that only writes the cache and reads none of it is left out, as in sub2api V2 usage statistics. Turned off, the counts are not kept.'
                    )}
                  </FormDescription>
                </SettingsSwitchContent>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isBusy}
                  />
                </FormControl>
              </SettingsSwitchItem>
            )}
          />

          <FormField
            control={form.control}
            name='probe_enabled'
            render={({ field }) => (
              <SettingsSwitchItem>
                <SettingsSwitchContent>
                  <FormLabel>
                    {t('Enable scheduled channel status polling')}
                  </FormLabel>
                  <FormDescription>
                    {t(
                      'Periodically probes enabled channels to build the 24-hour status timeline and average latency overview without disclosing internal channel details.'
                    )}
                  </FormDescription>
                </SettingsSwitchContent>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isBusy}
                  />
                </FormControl>
              </SettingsSwitchItem>
            )}
          />

          <div className='grid gap-6 md:grid-cols-2 lg:grid-cols-3'>
            <FormField
              control={form.control}
              name='cache_hit_rate_minutes'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Cache hit rate window (minutes)')}</FormLabel>
                  <FormControl>
                    <Input
                      type='number'
                      min={5}
                      max={1440}
                      step={1}
                      {...safeNumberFieldProps(field)}
                    />
                  </FormControl>
                  <FormDescription>
                    {t(
                      'The card shows the rate over this many recent minutes. Older counts are deleted, except those of the current hour, which its detail bar uses.'
                    )}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='probe_interval_minutes'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Polling interval (minutes)')}</FormLabel>
                  <FormControl>
                    <Input
                      type='number'
                      min={1}
                      max={1440}
                      step={1}
                      {...safeNumberFieldProps(field)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='probe_concurrency'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Probe concurrency')}</FormLabel>
                  <FormControl>
                    <Input
                      type='number'
                      min={1}
                      max={32}
                      step={1}
                      {...safeNumberFieldProps(field)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='probe_timeout_seconds'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Probe timeout (seconds)')}</FormLabel>
                  <FormControl>
                    <Input
                      type='number'
                      min={5}
                      max={120}
                      step={1}
                      {...safeNumberFieldProps(field)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='retention_hours'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Probe history retention (hours)')}</FormLabel>
                  <FormControl>
                    <Input
                      type='number'
                      min={24}
                      max={720}
                      step={1}
                      {...safeNumberFieldProps(field)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className='flex flex-col gap-3 border-t pt-4'>
            <span className='text-sm font-medium'>
              {t('Manual channel status probe')}
            </span>
            <div className='flex flex-wrap items-center gap-3'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                disabled={
                  isDirty || startProbeMutation.isPending || probeRunning
                }
                onClick={() => startProbeMutation.mutate()}
              >
                {startProbeMutation.isPending || probeRunning ? (
                  <Loader2 aria-hidden='true' className='size-4 animate-spin' />
                ) : (
                  <Play aria-hidden='true' className='size-4' />
                )}
                {probeRunning ? t('Checking...') : t('Check now')}
              </Button>
              {isDirty && (
                <span className='text-muted-foreground text-xs'>
                  {t('Save the settings first.')}
                </span>
              )}
            </div>

            {currentProbe && probeRunning && (
              <div
                className='bg-muted/40 flex items-center gap-2 rounded-lg px-3 py-2 text-sm'
                role='status'
              >
                <Loader2 aria-hidden='true' className='size-4 animate-spin' />
                <span>
                  {currentProbe.status !== 'pending' && currentProbe.state
                    ? t('Checked {{processed}} of {{total}} channels', {
                        processed: currentProbe.state.processed ?? 0,
                        total: currentProbe.state.total ?? 0,
                      })
                    : t('Waiting to start...')}
                </span>
                <span className='text-muted-foreground tabular-nums'>
                  · <ElapsedSeconds since={currentProbe.created_at} />
                </span>
              </div>
            )}

            {currentProbe?.status === 'succeeded' && (
              <div
                className='bg-success/10 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3 py-2 text-sm'
                role='status'
              >
                <CheckCircle2
                  aria-hidden='true'
                  className='text-success size-4'
                />
                <span>
                  {t('Done: {{succeeded}} passed, {{failed}} failed.', {
                    succeeded: currentProbe.result?.succeeded ?? 0,
                    failed: currentProbe.result?.failed ?? 0,
                  })}
                </span>
                <Link
                  to='/channel-status'
                  className='text-primary hover:underline'
                >
                  {t('Open channel status page')}
                </Link>
              </div>
            )}
          </div>

          <div className='flex flex-col gap-2 border-t pt-4'>
            <span className='text-sm font-medium'>
              {t('Clear cache records')}
            </span>
            <div className='flex flex-wrap items-center gap-2'>
              <ToggleGroup
                value={[clearMode]}
                onValueChange={(values) => {
                  const next = values.find((v) => v !== clearMode)
                  if (next === 'before' || next === 'all') {
                    setClearMode(next)
                  }
                }}
                variant='outline'
                size='sm'
                spacing={2}
                aria-label={t('What to delete')}
              >
                <ToggleGroupItem value='before'>
                  {t('Results before a time')}
                </ToggleGroupItem>
                <ToggleGroupItem value='all'>
                  {t('All results')}
                </ToggleGroupItem>
              </ToggleGroup>

              {clearMode === 'before' && (
                <>
                  <DateTimePicker
                    value={clearDate}
                    onChange={setClearDate}
                    className='w-full sm:w-80'
                  />
                  {QUICK_PICKS.map((pick) => (
                    <Button
                      key={pick.labelKey}
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={() =>
                        setClearDate(
                          new Date(Date.now() - 60_000 * pick.minutes)
                        )
                      }
                    >
                      {t(pick.labelKey)}
                    </Button>
                  ))}
                </>
              )}

              <Button
                type='button'
                variant='destructive'
                size='sm'
                disabled={
                  (clearMode === 'before' && !clearDate) ||
                  clearMutation.isPending
                }
                onClick={() => setConfirmClearOpen(true)}
              >
                <Trash2 aria-hidden='true' className='size-4' />
                {clearMode === 'all'
                  ? t('Clear all results')
                  : t('Clear older results')}
              </Button>
            </div>
          </div>

          <ConfirmDialog
            open={confirmClearOpen}
            onOpenChange={setConfirmClearOpen}
            title={t('Clear cache records')}
            desc={clearDesc}
            handleConfirm={() => clearMutation.mutate()}
            isLoading={clearMutation.isPending}
            destructive
            confirmText={t('Delete')}
          />
        </SettingsForm>
      </Form>
    </SettingsSection>
  )
}
