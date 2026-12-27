import * as React from 'react'
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from '@react-email/components'

/** Shared brand styling for all authentication emails (TukTuk24). */
export const authStyles = {
  main: {
    backgroundColor: '#ffffff',
    fontFamily: 'Arial, Helvetica, sans-serif',
    margin: 0,
  },
  container: { maxWidth: '600px', margin: '0 auto', padding: '32px 20px 44px' },
  brandBar: {
    backgroundColor: '#111111',
    borderRadius: '8px 8px 0 0',
    padding: '22px 24px',
  },
  brandText: {
    color: '#ffffff',
    fontSize: '20px',
    fontWeight: 700,
    margin: 0,
  },
  brandSub: {
    color: '#d6d6d6',
    fontSize: '11px',
    margin: '5px 0 0',
    letterSpacing: '1px',
  },
  content: {
    border: '1px solid #e2e8f0',
    borderTop: '0',
    borderRadius: '0 0 8px 8px',
    padding: '30px 24px',
  },
  h1: {
    color: '#111111',
    fontSize: '25px',
    lineHeight: '32px',
    margin: '0 0 16px',
  },
  text: { color: '#404040', fontSize: '15px', lineHeight: '24px', margin: '0 0 18px' },
  button: {
    backgroundColor: '#E1251B',
    color: '#ffffff',
    borderRadius: '999px',
    display: 'inline-block',
    fontSize: '13px',
    fontWeight: 700,
    letterSpacing: '1px',
    padding: '13px 28px',
    textDecoration: 'none',
    textTransform: 'uppercase' as const,
  },
  link: { color: '#111111', textDecoration: 'underline', wordBreak: 'break-all' as const },
  code: {
    backgroundColor: '#f6f6f6',
    borderLeft: '4px solid #E1251B',
    borderRadius: '6px',
    color: '#111111',
    fontSize: '28px',
    fontWeight: 700,
    letterSpacing: '6px',
    margin: '4px 0 22px',
    padding: '16px 18px',
  },
  footer: {
    color: '#8b95a5',
    fontSize: '12px',
    lineHeight: '19px',
    margin: '26px 0 0',
  },
}

export function AuthLayout({
  siteName,
  preview,
  heading,
  children,
}: {
  siteName?: string
  preview: string
  heading: string
  children: React.ReactNode
}) {
  const brand = siteName || 'TukTuk24'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={authStyles.main}>
        <Container style={authStyles.container}>
          <Section style={authStyles.brandBar}>
            <Img
              src="https://tuktuk24lisbon.com/brand/tuktuk24-logo-email.png"
              alt={brand}
              width="180"
              style={authStyles.brandText}
            />
            <Text style={authStyles.brandSub}>PRIVATE TUK TUK TOURS · LISBON</Text>
          </Section>
          <Section style={authStyles.content}>
            <Heading style={authStyles.h1}>{heading}</Heading>
            {children}
          </Section>
          <Text style={authStyles.footer}>
            {brand} · Lisbon, Portugal · This is an automated security email.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}
